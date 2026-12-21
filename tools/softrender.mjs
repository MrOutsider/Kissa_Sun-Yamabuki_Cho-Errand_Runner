// Tiny software rasterizer: renders a real three.js Scene (the game's world
// graphs) into an RGBA pixel buffer. Supports Lambert/Basic materials,
// per-texel sampling of the game's procedural mini-canvas textures, ambient +
// directional + point lights, FogExp2, transparency, multi-material boxes,
// and near-plane clipping (Sutherland-Hodgman) so huge quads (the ground)
// render correctly from street level.
export function makeRenderer(THREE) {
  const texCache = new WeakMap();
  const NEAR = 0.06;

  function texInfo(map) {
    if (!map) return null;
    let info = texCache.get(map);
    if (info) return info;
    map.updateMatrix();
    const img = map.image;
    info = { m: map.matrix.elements, img: (img && img.isMiniCanvas) ? img : null, avg: null };
    if (info.img) {
      const d = info.img.data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 0) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      }
      info.avg = n ? [r / n / 255, g / n / 255, b / n / 255] : [0.8, 0.8, 0.8];
    }
    texCache.set(map, info);
    return info;
  }

  function sampleTex(info, u, v, out) {
    const m = info.m;
    let tu = m[0] * u + m[3] * v + m[6];
    let tv = m[1] * u + m[4] * v + m[7];
    tu -= Math.floor(tu); tv -= Math.floor(tv);
    const img = info.img;
    const W = img.width, H = img.height;
    const ix = Math.min(W - 1, (tu * W) | 0);
    const iy = Math.min(H - 1, Math.max(0, H - 1 - ((tv * H) | 0))); // flipY: v=0 is the canvas bottom row
    const o = (iy * W + ix) * 4;
    const d = img.data;
    const a = d[o + 3] / 255;
    out[0] = out[0] * (1 - a) + (d[o] / 255) * a;
    out[1] = out[1] * (1 - a) + (d[o + 1] / 255) * a;
    out[2] = out[2] * (1 - a) + (d[o + 2] / 255) * a;
  }

  return function renderScene(scene, camera, W, H) {
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const pv = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const viewM = camera.matrixWorldInverse;
    const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);

    const px = new Float32Array(W * H * 3);
    const pz = new Float32Array(W * H).fill(Infinity);
    const bg = (scene.background && scene.background.isColor) ? scene.background : new THREE.Color(0, 0, 0);
    for (let i = 0; i < W * H; i++) { px[i * 3] = bg.r; px[i * 3 + 1] = bg.g; px[i * 3 + 2] = bg.b; }

    const amb = [0, 0, 0];
    const dirs = [];
    const points = [];
    scene.traverse((o) => {
      if (o.isAmbientLight) {
        amb[0] += o.color.r * o.intensity; amb[1] += o.color.g * o.intensity; amb[2] += o.color.b * o.intensity;
      } else if (o.isHemisphereLight) {
        // approximate the hemi fill with its sky color at reduced strength
        const k = o.intensity * 0.6;
        amb[0] += o.color.r * k; amb[1] += o.color.g * k; amb[2] += o.color.b * k;
      } else if (o.isDirectionalLight) {
        dirs.push({ c: o.color, i: o.intensity, d: o.position.clone().normalize() });
      } else if (o.isPointLight) {
        points.push({ c: o.color, i: o.intensity, p: o.position.clone(), range: o.distance || 10 });
      }
    });

    const fog = scene.fog;
    const fogD = fog ? fog.density * (camera.userData.fogScale ?? 1) : 0;
    const fogC = fog ? fog.color : null;

    const opaque = [];
    const transparent = [];
    // traverseVisible skips whole hidden subtrees (like the real renderer);
    // plain traverse would draw meshes under an invisible parent group
    scene.traverseVisible((o) => {
      if (o.isMesh && o.visible && o.geometry && o.geometry.attributes.position) {
        (o.material.transparent ? transparent : opaque).push(o);
      }
    });

    const wp = new THREE.Vector3(), clip = new THREE.Vector4();
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nrm = new THREE.Vector3();
    const tmp = [0, 0, 0];
    const viewP = new THREE.Vector3();

    function rasterTri(A, B, C, shade) {
      // A/B/C: {sx, sy, w, u, v}; perspective-correct interpolation:
      // depth = 1 / (b0/wA + b1/wB + b2/wC), attrs weighted by b_i/(w_i*depth)
      const invA = 1 / A.w, invB = 1 / B.w, invC = 1 / C.w;
      const area = (B.sx - A.sx) * (C.sy - A.sy) - (C.sx - A.sx) * (B.sy - A.sy);
      if (Math.abs(area) < 1e-9) return;
      const invArea = 1 / area;
      const minX = Math.max(0, Math.floor(Math.min(A.sx, B.sx, C.sx)));
      const maxX = Math.min(W - 1, Math.ceil(Math.max(A.sx, B.sx, C.sx)));
      const minY = Math.max(0, Math.floor(Math.min(A.sy, B.sy, C.sy)));
      const maxY = Math.min(H - 1, Math.ceil(Math.max(A.sy, B.sy, C.sy)));
      for (let y = minY; y <= maxY; y++) {
        const py = y + 0.5;
        for (let x = minX; x <= maxX; x++) {
          const pxx = x + 0.5;
          const w0 = ((B.sx - pxx) * (C.sy - py) - (C.sx - pxx) * (B.sy - py)) * invArea;
          const w1 = ((C.sx - pxx) * (A.sy - py) - (A.sx - pxx) * (C.sy - py)) * invArea;
          const w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const s = w0 * invA + w1 * invB + w2 * invC;
          const depth = 1 / s;
          const zi = y * W + x;
          if (shade.transparent) {
            const al = shade.opacity;
            px[zi * 3] = px[zi * 3] * (1 - al) + shade.r * al;
            px[zi * 3 + 1] = px[zi * 3 + 1] * (1 - al) + shade.g * al;
            px[zi * 3 + 2] = px[zi * 3 + 2] * (1 - al) + shade.b * al;
          } else if (depth < pz[zi]) {
            pz[zi] = depth;
            let r = shade.r, g = shade.g, b = shade.b;
            if (shade.info) {
              const f0 = w0 * invA * depth, f1 = w1 * invB * depth, f2 = w2 * invC * depth;
              const u = f0 * A.u + f1 * B.u + f2 * C.u;
              const v = f0 * A.v + f1 * B.v + f2 * C.v;
              sampleTex(shade.info, u, v, tmp);
              r *= tmp[0]; g *= tmp[1]; b *= tmp[2];
            }
            if (shade.fogMix > 0.001) {
              const fm = shade.fogMix;
              r = r * (1 - fm) + shade.fogR * fm;
              g = g * (1 - fm) + shade.fogG * fm;
              b = b * (1 - fm) + shade.fogB * fm;
            }
            px[zi * 3] = r; px[zi * 3 + 1] = g; px[zi * 3 + 2] = b;
          }
        }
      }
    }

    const verts = [];
    function pushVert(posW, uvA) {
      clip.set(posW.x, posW.y, posW.z, 1).applyMatrix4(pv);
      verts.push({
        cw: clip.w,
        cx: clip.x, cy: clip.y, cz: clip.z,
        px: posW.x, py: posW.y, pz: posW.z,
        u: uvA ? uvA[0] : 0, v: uvA ? uvA[1] : 0,
      });
    }

    // Sutherland-Hodgman clip against the near plane (w > NEAR)
    function clipNear(out) {
      out.length = 0;
      const n = verts.length;
      for (let i = 0; i < n; i++) {
        const cur = verts[i], nxt = verts[(i + 1) % n];
        const dIn = cur.cw - NEAR, dNext = nxt.cw - NEAR;
        if (dIn >= 0) out.push(cur);
        if ((dIn >= 0) !== (dNext >= 0)) {
          const t = dIn / (dIn - dNext);
          out.push({
            cw: cur.cw + (nxt.cw - cur.cw) * t,
            cx: cur.cx + (nxt.cx - cur.cx) * t,
            cy: cur.cy + (nxt.cy - cur.cy) * t,
            cz: cur.cz + (nxt.cz - cur.cz) * t,
            px: cur.px + (nxt.px - cur.px) * t,
            py: cur.py + (nxt.py - cur.py) * t,
            pz: cur.pz + (nxt.pz - cur.pz) * t,
            u: cur.u + (nxt.u - cur.u) * t,
            v: cur.v + (nxt.v - cur.v) * t,
          });
        }
      }
    }

    const clipped = [];
    const shade = { r: 0, g: 0, b: 0, info: null, transparent: false, opacity: 1 };

    function drawMesh(mesh, mat, idxStart, idxEnd) {
      const geom = mesh.geometry;
      const posAttr = geom.attributes.position;
      const uvAttr = geom.attributes.uv;
      const index = geom.index;
      const mw = mesh.matrixWorld;
      const info = texInfo(mat.map);
      const baseR = mat.color ? mat.color.r : 1;
      const baseG = mat.color ? mat.color.g : 1;
      const baseB = mat.color ? mat.color.b : 1;
      const basic = !!mat.isMeshBasicMaterial;
      shade.info = info;
      shade.transparent = (mat.opacity !== undefined && mat.opacity < 1);
      shade.opacity = mat.opacity !== undefined ? mat.opacity : 1;

      const total = (index ? index.count : posAttr.count) / 3;
      const t0 = Math.max(0, Math.floor(idxStart / 3));
      const t1 = Math.min(total, Math.ceil(idxEnd / 3));

      for (let t = t0; t < t1; t++) {
        const i0 = index ? index.getX(t * 3) : t * 3;
        const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
        verts.length = 0;
        wp.fromBufferAttribute(posAttr, i0).applyMatrix4(mw);
        pushVert(wp, uvAttr ? [uvAttr.getX(i0), uvAttr.getY(i0)] : null);
        wp.fromBufferAttribute(posAttr, i1).applyMatrix4(mw);
        pushVert(wp, uvAttr ? [uvAttr.getX(i1), uvAttr.getY(i1)] : null);
        wp.fromBufferAttribute(posAttr, i2).applyMatrix4(mw);
        pushVert(wp, uvAttr ? [uvAttr.getX(i2), uvAttr.getY(i2)] : null);
        if (verts[0].cw <= NEAR && verts[1].cw <= NEAR && verts[2].cw <= NEAR) continue;

        clipNear(clipped);
        if (clipped.length < 3) continue;

        // face normal (world space), flipped toward the camera
        const A0 = clipped[0], B0 = clipped[1], C0 = clipped[2];
        e1.set(B0.px - A0.px, B0.py - A0.py, B0.pz - A0.pz);
        e2.set(C0.px - A0.px, C0.py - A0.py, C0.pz - A0.pz);
        nrm.crossVectors(e1, e2).normalize();
        const cx = (A0.px + B0.px + C0.px) / 3;
        const cy = (A0.py + B0.py + C0.py) / 3;
        const cz = (A0.pz + B0.pz + C0.pz) / 3;
        if (nrm.x * (camPos.x - cx) + nrm.y * (camPos.y - cy) + nrm.z * (camPos.z - cz) < 0) nrm.negate();

        // lighting
        let lr = amb[0], lg = amb[1], lb = amb[2];
        if (!basic) {
          for (const dl of dirs) {
            const nd = Math.max(0, nrm.x * dl.d.x + nrm.y * dl.d.y + nrm.z * dl.d.z);
            lr += dl.c.r * dl.i * 0.38 * nd;
            lg += dl.c.g * dl.i * 0.38 * nd;
            lb += dl.c.b * dl.i * 0.38 * nd;
          }
          for (const pl of points) {
            const dx = pl.p.x - cx, dy = pl.p.y - cy, dz = pl.p.z - cz;
            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (dist > pl.range) continue;
            const nd = Math.max(0, (nrm.x * dx + nrm.y * dy + nrm.z * dz) / (dist || 1));
            const att = (1 - dist / pl.range) * pl.i * 0.16;
            lr += pl.c.r * nd * att; lg += pl.c.g * nd * att; lb += pl.c.b * nd * att;
          }
        }

        // fog by average view distance
        let fogMix = 0;
        if (fogC) {
          viewP.set(cx, cy, cz).applyMatrix4(viewM);
          const d = Math.abs(viewP.z);
          fogMix = 1 - Math.exp(-(d * fogD) * (d * fogD));
        }
        shade.info = info;
        shade.fogMix = fogMix;
        shade.fogR = fogC ? fogC.r : 0;
        shade.fogG = fogC ? fogC.g : 0;
        shade.fogB = fogC ? fogC.b : 0;
        shade.r = baseR * lr; shade.g = baseG * lg; shade.b = baseB * lb;

        for (let i = 1; i < clipped.length - 1; i++) {
          const P = clipped[0], Q = clipped[i], R = clipped[i + 1];
          rasterTri(
            { sx: (P.cx / P.cw * 0.5 + 0.5) * W, sy: (1 - (P.cy / P.cw * 0.5 + 0.5)) * H, w: P.cw, u: P.u, v: P.v },
            { sx: (Q.cx / Q.cw * 0.5 + 0.5) * W, sy: (1 - (Q.cy / Q.cw * 0.5 + 0.5)) * H, w: Q.cw, u: Q.u, v: Q.v },
            { sx: (R.cx / R.cw * 0.5 + 0.5) * W, sy: (1 - (R.cy / R.cw * 0.5 + 0.5)) * H, w: R.cw, u: R.u, v: R.v },
            shade
          );
        }
      }
    }

    function drawGrouped(mesh) {
      const mats = mesh.material;
      if (Array.isArray(mats)) {
        const geom = mesh.geometry;
        const posAttr = geom.attributes.position;
        const index = geom.index;
        const total = index ? index.count : posAttr.count;
        const groups = geom.groups.length ? geom.groups : [{ start: 0, count: total, materialIndex: 0 }];
        for (const g of groups) {
          const mat = mats[g.materialIndex] || mats[0];
          drawMesh(mesh, mat, g.start, g.start + (g.count === Infinity ? total - g.start : g.count));
        }
      } else {
        drawMesh(mesh, mesh.material, 0, Infinity);
      }
    }

    for (const m of opaque) drawGrouped(m);
    for (const m of transparent) drawGrouped(m);

    const out = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      out[i * 4] = Math.min(255, px[i * 3] * 255);
      out[i * 4 + 1] = Math.min(255, px[i * 3 + 1] * 255);
      out[i * 4 + 2] = Math.min(255, px[i * 3 + 2] * 255);
      out[i * 4 + 3] = 255;
    }
    return out;
  };
}
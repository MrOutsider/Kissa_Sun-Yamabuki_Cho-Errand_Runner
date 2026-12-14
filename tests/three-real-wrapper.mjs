import * as T from './three.module.js';
class StubRenderer {
  constructor() { this.shadowMap = {}; this.outputColorSpace = ''; }
  setSize() {} render() {} setPixelRatio() {}
}
export const THREE = { ...T, WebGLRenderer: StubRenderer };

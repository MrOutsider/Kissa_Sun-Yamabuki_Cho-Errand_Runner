#!/usr/bin/env bash
# Headless integration test for ../index.html using real three.js + DOM stubs.
# Usage: bash tests/run_tests.sh
set -e
cd "$(dirname "$0")"
if [ ! -f three.module.js ]; then
  echo "Downloading three.js r160 (CDN copy used by the game)..."
  curl -sL https://unpkg.com/three@0.160.0/build/three.module.js -o three.module.js
fi
sed -n '/<script type="module">/,/<\/script>/p' ../index.html | sed '1d;$d' \
  | sed "s|import \* as THREE from 'three';||" > .build_body.mjs
{
  cat prelude.mjs
  echo "import { THREE } from './three-real-wrapper.mjs';"
  cat .build_body.mjs harness_full.mjs
} > .build_test.mjs
node .build_test.mjs

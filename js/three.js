// Re-export local copy of three.js (bundled & minified r187, MIT) so every module
// imports through a relative path. Works on GitHub Pages without import maps.
export * from '../vendor/three.module.min.js';

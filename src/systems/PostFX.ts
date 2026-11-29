import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { Engine } from '../core/Engine';

/**
 * 克制电影感后期：仅对真实灯源产生柔和辉光（不让草地/墙面过曝），自然色彩与胶片暗角。
 */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    saturation: { value: 1.08 },
    contrast: { value: 1.09 },
    warmTint: { value: new THREE.Vector3(1.01, 0.995, 0.96) },
    vignette: { value: 0.24 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float saturation;
    uniform float contrast;
    uniform vec3 warmTint;
    uniform float vignette;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c *= warmTint;
      c = (c - 0.5) * contrast + 0.5;
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(lum), c, saturation);
      vec2 d = vUv - 0.5;
      c *= 1.0 - vignette * dot(d, d) * 1.75;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

export class PostFX {
  composer: EffectComposer;
  private bloom: UnrealBloomPass;

  constructor(private engine: Engine) {
    const size = engine.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.composer = new EffectComposer(engine.renderer);
    this.composer.addPass(new RenderPass(engine.scene, engine.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.065, 0.55, 0.98);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    const grade = new ShaderPass(GradeShader);
    grade.renderToScreen = true;
    this.composer.addPass(grade);
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const size = this.engine.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.composer.setSize(size.x, size.y);
  }

  render() {
    this.composer.render();
  }
}

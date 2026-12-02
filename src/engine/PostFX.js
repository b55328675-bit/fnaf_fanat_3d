import * as THREE from 'three';
import { EffectComposer } from '../../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from '../../vendor/three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from '../../vendor/three/addons/postprocessing/OutputPass.js';

const HorrorShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uChromatic: { value: 0.0012 },
    uGrain: { value: 0.05 },
    uCamMode: { value: 0.0 },
    uVignette: { value: 0.42 },
    uDamageFlash: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uChromatic;
    uniform float uGrain;
    uniform float uCamMode;
    uniform float uVignette;
    uniform float uDamageFlash;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;

      // Subtle CRT barrel warp in camera mode
      if (uCamMode > 0.5) {
        vec2 centered = uv - 0.5;
        float r2 = dot(centered, centered);
        uv = 0.5 + centered * (1.0 + r2 * 0.14);
        // Analog horizontal tape tear jitter
        float band = step(0.96, sin(uv.y * 28.0 + uTime * 19.0));
        uv.x += band * (rand(vec2(uTime, uv.y)) - 0.5) * 0.018;
      }

      vec2 dir = uv - 0.5;
      float dist = length(dir);
      vec2 shift = dir * uChromatic * (1.0 + dist * 2.2);

      float r = texture2D(tDiffuse, clamp(uv + shift, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).g;
      float b = texture2D(tDiffuse, clamp(uv - shift, 0.001, 0.999)).b;
      vec3 col = vec3(r, g, b);

      // CCTV Surveillance tint & scanlines
      if (uCamMode > 0.5) {
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 cctv = vec3(lum * 0.78, lum * 1.05, lum * 0.84);
        col = mix(col, cctv, 0.78);
        float scan = 0.90 + 0.10 * sin(uv.y * 420.0 + uTime * 14.0);
        col *= scan;
      }

      // Film grain
      float n = (rand(uv + fract(uTime)) - 0.5) * uGrain;
      col += n;

      // Vignette
      float vig = smoothstep(0.92, 0.25, dist * (1.0 + uVignette));
      col *= mix(1.0, vig, 0.72);

      // Jumpscare red shock flash
      col = mix(col, vec3(col.r * 1.5 + 0.25, col.g * 0.2, col.b * 0.2), uDamageFlash);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class PostFX {
  constructor(renderer, scene, camera) {
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.42, // strength
      0.55, // radius
      0.72  // threshold
    );
    this.horrorPass = new ShaderPass(HorrorShader);
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.horrorPass);
    this.composer.addPass(this.outputPass);
  }

  setCamera(cam) {
    this.renderPass.camera = cam;
  }

  setSize(w, h) {
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  render(dt, { time, camMode, tension, jumpscareActive, hallucination }) {
    const u = this.horrorPass.uniforms;
    u.uTime.value = time;
    u.uCamMode.value = camMode ? 1.0 : 0.0;
    u.uChromatic.value = jumpscareActive
      ? 0.016 + Math.random() * 0.015
      : hallucination
      ? 0.022
      : camMode
      ? 0.0028
      : 0.0008 + tension * 0.0045;
    u.uGrain.value = camMode ? 0.11 : jumpscareActive ? 0.15 : 0.045 + tension * 0.04;
    u.uVignette.value = camMode ? 0.62 : 0.36 + tension * 0.28;
    u.uDamageFlash.value = jumpscareActive ? (Math.random() > 0.45 ? 0.35 : 0.0) : 0.0;

    this.composer.render(dt);
  }
}

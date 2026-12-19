import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const gold = [1, .435, .103];
export const ice = [.026, .34, 1];
export const warm = [1, .55, .206];

let seed = 241224;
export function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
export const spread = () => random() + random() + random() - 1.5;
export const time = {value: 0};
export const pixelScale = {value: 1};

// A batch keeps tiny pin lights, defocused discs and diffraction stars in
// the same draw call. All sizes are in scene units, independent of the viewport.
export class Lights {
  positions = [];
  colors = [];
  props = [];

  add(x, y, z, diameter, tint, power, kind = 0, flicker = .6) {
    this.positions.push(x, y, z);
    this.colors.push(...tint.map(c => c * power));
    this.props.push(diameter, kind, random() * 100, flicker);
  }

  mesh(motion = '', order = 2) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('radiance', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('params', new THREE.Float32BufferAttribute(this.props, 4));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { time, pixelScale },
      vertexShader: `
        attribute vec3 radiance;
        attribute vec4 params;
        uniform float time;
        uniform float pixelScale;
        varying vec3 light;
        varying float kind;
        varying float phase;
        void main() {
          kind = params.y;
          phase = params.z;
          vec3 p = position;
          float size = params.x;
          float pulse = sin(time * (1.5 + fract(phase) * 2.3) + phase);
          float energy = 1.0 + params.w * (pulse * .63 + .37 * sin(phase*8. + 5.7*time));
          ${motion}
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          float px = size * pixelScale / -mv.z;
          gl_PointSize = max(2., px);
          light = radiance * energy * min(1., px*px*.25);
        }`,
      fragmentShader: `
        varying vec3 light;
        varying float kind;
        varying float phase;
        void main() {
          vec2 uv = gl_PointCoord * 2. - 1.;
          float r2 = dot(uv,uv);
          if (r2 >= 1.) discard;
          float f;
          if (kind < .5) {
            f = exp(-4.5*r2) * (1. - r2);
          } else if (kind < 1.5) {
            vec2 a = abs(uv);
            vec2 d = abs(vec2(uv.x-uv.y,uv.x+uv.y)) * .707;
            float ray = exp(-min(a.x,a.y)*52.) + .42*exp(-min(d.x,d.y)*71.);
            f = (ray * pow(1.-sqrt(r2), 2.) + exp(-r2*160.)*2. + .15*exp(-r2*12.)) * .76;
          } else if (kind < 2.5) {
            f = (1. - smoothstep(.54, 1., r2)) * (.8 + .45*r2);
          } else {
            f = (exp(-5.*r2) + 2.*exp(-33.*r2)) * (1.-r2);
          }
          gl_FragColor = vec4(light * f, 1.);
        }`
    });
    const points = new THREE.Points(geometry, mat);
    points.frustumCulled = false;
    points.renderOrder = order;
    return points;
  }
}

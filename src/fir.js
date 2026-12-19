import * as THREE from 'three';
import {Lights, TAU, random, spread, warm, gold, ice, time} from './lights.js';

// Height, spread, number of sprays, rise of each tip relative to its root.
const tiers = [
  [121, 426, 64, -44], [192, 380, 56, -12], [297, 348, 53, 18],
  [385, 304, 51, 40], [445, 274, 45, 58], [533, 241, 41, 68],
  [610, 204, 39, 61], [683, 172, 37, 67], [755, 144, 34, 61],
  [815, 116, 31, 56], [859, 86, 26, 53], [913, 59, 22, 48],
  [953, 40, 19, 46], [994, 21, 13, 42]
];

function needles(root, tip, style) {
  // Each fibre is a short curved strip expanded across the view. This gives
  // physical depth and variable line weights even on GPUs limited to 1px lines.
  const geo = new THREE.InstancedBufferGeometry();
  const vertices = [], indices = [];
  for (let i = 0; i <= 4; i++) {
    vertices.push(-1, i/4, 0, 1, i/4, 0);
    const k = i*2;
    if (i) indices.push(k-2,k-1,k, k,k-1,k+1);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.setAttribute('root', new THREE.InstancedBufferAttribute(new Float32Array(root), 3));
  geo.setAttribute('tip', new THREE.InstancedBufferAttribute(new Float32Array(tip), 3));
  geo.setAttribute('style', new THREE.InstancedBufferAttribute(new Float32Array(style), 4));
  geo.instanceCount = tip.length / 3;
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {time},
    vertexShader: `
      attribute vec3 root, tip;
      attribute vec4 style;
      uniform float time;
      varying vec3 tint;
      varying vec2 edge;
      void main() {
        float t = position.y;
        vec3 v = tip-root;
        vec3 bend = vec3(-v.z*.045, style.y, v.x*.045);
        vec3 p = mix(root,tip,t) + bend * (4.*t*(1.-t));
        vec4 mv = modelViewMatrix * vec4(p,1.);
        vec3 tangent = mat3(modelViewMatrix) * (v + bend*(4.-8.*t));
        vec2 normal = normalize(vec2(-tangent.y,tangent.x));
        edge = vec2(position.x,(1.-t)*length(v)/style.x);
        mv.xy += normal * position.x * style.x * (.58+.5*t);
        gl_Position = projectionMatrix * mv;

        vec3 radial = normalize(mat3(modelViewMatrix)*vec3(tip.x,0.,tip.z));
        float rim = 1. - smoothstep(.0,.95,abs(radial.z));
        float crown = smoothstep(670.,1020.,tip.y);
        float base = 1. - smoothstep(70.,345.,tip.y);
        float height = smoothstep(95.,430.,tip.y);
        float tipLight = .075 + .925*t*t*t;
        float sparkle = pow(max(0.,sin(style.z*75.+radial.x*9.+time*.75)),12.);
        float strength = (.059 + 1.54*rim + .77*crown) * tipLight;
        strength *= (.18+.82*height+.14*rim) * (.91+.67*sparkle);
        vec3 blue = mix(vec3(.001,.115,.78), vec3(.002,.335,1.4), .70*rim+.21*t);
        blue += vec3(.65,.74,.91)*pow(crown,9.);
        tint = vec3(.0003,.001,.003) + blue * (.008 + strength) * style.z;
        tint += vec3(.0006,.005,.018)*height*t;
        tint += vec3(1.,.46,.135) * style.w * (t*t+.15) * (.24+.76*base+.34*rim);
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 edge;
      void main(){
        float d = length(vec2(edge.x,max(0.,1.-edge.y)));
        if (d>1.) discard;
        gl_FragColor = vec4(tint * (1.-d*d*.8), 1.);
      }`
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  return mesh;
}

export function createFir() {
  const tree = new THREE.Group();
  const roots = [], tips = [], styles = [];
  const jewels = new Lights();
  const ends = new Lights();
  for (const [y,r,n,rise] of tiers) {
    const offset = random()*TAU;
    for (let j = 0; j < n; j++) {
      const az = offset + TAU*(j + random()*.55)/n;
      const scale = Math.min(1, .26 + r/240);
      const length = r*(.89+random()*.155+.032*Math.sin(az*5+y));
      const h = y + spread()*42*scale;
      const rootHeight = y - rise + spread()*65*scale;
      const cross = spread()*.24;
      const light = .25 + random()**1.6 * 1.52;
      const count = Math.floor(50 + scale*55);
      for (let b=0; b<count; b++) {
        const a = az + spread()*(.12 + 18/r);
        const q = Math.sqrt(random());
        const l = length*(.52 + q*.48) + spread()*15*scale;
        const endY = THREE.MathUtils.clamp(h + (q-.65)*rise*.7 + spread()*68*scale,24,1021);
        const x = l*Math.sin(a), z = l*Math.cos(a);
        const start = random()*.49;
        const startR = start*length;
        roots.push(startR*Math.sin(az+cross), rootHeight + start*(endY-rootHeight), startR*Math.cos(az+cross));
        tips.push(x, endY, z);
        const power = light*(.07+random()**2.2*1.84)*(.5+.5*q);
        const amber = random() < (y < 210 ? .115 : .022) ? random()**3 * .84 : 0;
        styles.push((.94+random()**1.8*2.68)*(.73+.27*scale), scale*(spread()*16-4), power, amber);

        if (q > .56 && random() < .32) {
          ends.add(x,endY,z, 2.7+random()*6, random()<.82 ? [.003,.24,1] : warm, random()**3 * 1.48, 0);
        }
        if (q>.78 && random()<.078) {
          const color = random() < .52 ? warm : [.009,.19,1];
          const size = 3 + random()**3*14;
          jewels.add(x,endY,z,size,color,1+random()*5);
          if (size > 10) {
            jewels.add(x,endY,z,size*3.3,color,.12,3);
            if (random()<.48) jewels.add(x,endY,z,size*3.5,color,1.7,1);
          }
        }
      }
      // Tiny clusters of gilded needles catch the light on the outer sprays.
      if (random() < .38) {
        const x = Math.sin(az)*length, z = Math.cos(az)*length;
        const radius = 4+random()*10;
        for (let i=0;i<35;i++) {
          const u = (i%8)*TAU/8 + j;
          const d = radius*random();
          jewels.add(x+Math.cos(u)*d,h+Math.sin(u)*d,z+spread()*6,2+random()*3,gold,.18+random()*1.35);
        }
        jewels.add(x,h,z, radius*3.4, warm, .48, 1);
      }
    }
  }
  tree.add(needles(roots,tips,styles), ends.mesh(), jewels.mesh());
  return tree;
}

import * as THREE from 'three';
import { Lights, random, spread, gold, warm, time } from './lights.js';

// The curve is sampled in half turns, starting just behind the treetop.
const levels = [954, 783, 636, 394, 251, 67];
function path(u, dr = 0, dy = 0) {
  const a = u * Math.PI;
  const clearance = 16*Math.exp(-13*(u-.5)**2);
  const radius = Math.max(18, 72 + u*125 - 6.45*u*u + dr + clearance);
  const turn = THREE.MathUtils.clamp(Math.floor(u),0,4);
  const f = u-turn;
  const start = levels[turn], end = levels[turn+1];
  const slopeIn = ((levels[turn+1] - (levels[turn-1] ?? 1120)) / 2);
  const slopeOut = (((levels[turn+2] ?? -130) - start) / 2);
  const h = THREE.MathUtils.lerp(start,end,f*f*(3-2*f)) +
    f*(1-f)*(slopeIn*(1-f)-slopeOut*f) - 3.4*Math.sin(2*a) + dy;
  return new THREE.Vector3(Math.cos(a)*radius, h, Math.sin(a)*radius);
}

function filament(phase, amplitude, size, brightness) {
  const curve = [];
  for (let i=0; i<=350; i++) {
    const u = -.39 + 5.61*i/350;
    const wave = 4.8*u+phase;
    curve.push(path(u, amplitude*Math.cos(wave), amplitude*Math.sin(wave)));
  }
  const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve), 550, size, 8, false);
  const material = new THREE.ShaderMaterial({
    uniforms: {time, brightness: {value:brightness}},
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `
      varying float along;
      varying float facing;
      void main() {
        along = uv.x;
        facing = (normalMatrix * normal).z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float time, brightness;
      varying float along;
      varying float facing;
      void main() {
        float trail = smoothstep(.004,.036,along) * (1.-smoothstep(.72,.835,along));
        float glow = .83 + .17 * sin(along*43.+time*2.);
        float centre = max(facing,0.);
        vec3 c = mix(vec3(1.,.402,.082),vec3(1.,.545,.24),centre*centre);
        gl_FragColor = vec4(c * brightness * glow * trail * (.13+.87*centre), 1.);
      }`
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1;
  return mesh;
}

// Short, soft streaks curve around the widest turns of the spiral.
function trails() {
  const positions = [], uv = [], strength = [], indices = [];
  for (let j=0; j<395; j++) {
    const u = 1.64 + random() * 2.99;
    const radius = 12 + random()**2 * 101;
    const y = spread()*85;
    const w = 1.8 + random()**2*11;
    const intensity = (.014 + random()**4*.33) * Math.min(1,(4.63-u)*4);
    const length = .014 + random()**3*.105;
    for (let k=0; k<=6; k++) {
      const s = k/6;
      const p = path(u+length*s, radius, y);
      const i = strength.length;
      positions.push(p.x,p.y-w,p.z,p.x,p.y+w,p.z);
      uv.push(s,-1,s,1);
      strength.push(intensity,intensity);
      if (k) indices.push(i-2,i,i-1,i-1,i,i+1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('glow',new THREE.Float32BufferAttribute(strength,1));
  geo.setIndex(indices);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    uniforms:{time},
    vertexShader: `
      attribute float glow;
      uniform float time;
      varying vec2 st;
      varying float energy;
      void main(){
        st = uv;
        vec3 p = position;
        p.xz += vec2(-p.z,p.x) * .056 * sin(glow*121. + time*.56);
        energy = glow * (.66+.34*sin(time*1.2+glow*345.));
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      varying float energy;
      void main(){
        float d = st.y * st.y;
        float fade = sin(st.x*3.14159)*exp(-2.7*d)*(1.-d);
        gl_FragColor = vec4(vec3(1.,.49,.188)*fade*energy,1.);
      }`
  });
  mat.forceSinglePass = true;
  return new THREE.Mesh(geo,mat);
}

export function createGarland() {
  const group = new THREE.Group();
  group.add(filament(0, 0, 4.5, 6.5), filament(0, 0, 10, .42));
  for (let i=0; i<7; i++) group.add(filament(i*5.3, 6+i*2.25, .48+random()*.77, .13+random()*.41));

  const dust = new Lights();
  for (let i=0; i<32900; i++) {
    const u = -.23 + 5.14*Math.pow(random(),.78);
    const width = (29+random()**1.5*63) * (.6+.103*u) * (1+.34*Math.sin(6*u+.8));
    const dy = spread()*width;
    const v = path(u, spread()*width*1.45, dy);
    const haze = random() < .18;
    const s = .91+u*.065;
    const outOfFocus = 1-THREE.MathUtils.smoothstep(v.z, -120, 200);
    const size = (haze ? 3+random()**2*(7+outOfFocus*12) : 1.65+random()**1.74*5.7) * s;
    const fade = Math.min(1, (u+.23)*4, (4.94-u)*1.72);
    const intensity = haze ? .021+random()**2*.29 : .27+random()**3*3.45;
    dust.add(v.x, v.y, v.z, size, random()<.72 ? gold : warm, intensity*fade, haze?2:0, .95);
    if (!haze && random()<.006) dust.add(v.x,v.y,v.z,12+random()*18,warm,1.16*fade,1);
  }
  group.add(dust.mesh(`
    float drift = sin(time*.67 + phase);
    float a = .022*drift;
    p.xz += a*vec2(-p.z,p.x);
    p.y += cos(phase*3.7+time)*4. + drift*1.9;
    energy *= .8+.2*sin(.044*p.y-time*2.);
  `));
  group.add(trails());
  return group;
}

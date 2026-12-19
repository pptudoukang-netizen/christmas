import * as THREE from 'three';
import { Lights, TAU, random, spread, warm, ice, gold, time } from './lights.js';

export function createStar() {
  const group = new THREE.Group();
  const corners = Array.from({length:10}, (_,i) => {
    const a = TAU*i/10;
    const r = i%2 ? 51 : 111;
    return new THREE.Vector2(Math.sin(a)*r, Math.cos(a)*r);
  });
  const shape = new THREE.Shape();
  corners.forEach((v,i) => {
    const d = i%2 ? .04 : .085;
    const before = v.clone().lerp(corners[(i+9)%10],d);
    const after = v.clone().lerp(corners[(i+1)%10],d);
    if (i===0) shape.moveTo(before.x,before.y);
    else shape.lineTo(before.x,before.y);
    shape.quadraticCurveTo(v.x,v.y,after.x,after.y);
  });
  shape.closePath();
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{
    depth: 12, bevelSegments: 5, steps: 1, bevelSize: 3, bevelThickness: 4
  }).center(), new THREE.ShaderMaterial({
    uniforms: {time},
    vertexShader: `
      varying float face;
      void main(){
        face = (normalMatrix*normal).z;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying float face;
      uniform float time;
      void main(){
        vec3 c = mix(vec3(.11,1.2,4.),vec3(.97,2.8,5.4),smoothstep(.05,1.,face));
        gl_FragColor = vec4(c * (1.+.05*sin(time*2.)),1.);
      }`
  }));
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(10,12,79,18), new THREE.MeshBasicMaterial({color:0xc0eaff}));
  stem.position.set(0,-83,-15);
  const halo = new Lights();
  halo.add(0,0,-20,540,[.006,.303,1],.28,3,.105);
  halo.add(0,0,-23,890,[.006,.15,.62],.05,3,.19);
  for(let i=0;i<10;i+=2) {
    const {x,y} = corners[i];
    halo.add(x*.96,y*.96,-8,104,ice,.36,3,.33);
  }
  group.add(star, stem, halo.mesh());
  group.position.y = 1106;
  return group;
}

export function createSky() {
  const sky = new Lights();
  const white = [.48,.76,1];
  for(let i=0;i<1900;i++) {
    const x = (random()-.5)*7800, y = -220+random()*3300, z = -800-random()*3200;
    const r = random();
    if(r<.072) {
      sky.add(x,y,z, 17+random()*47,white, .24+random()*1.84,1,.83);
    } else if (r<.24) {
      sky.add(x,y,z, 5+random()**2*28, random()<.82?ice:gold, .004+random()**6*.098, 2);
    } else {
      sky.add(x,y,z, 1.1+random()**1.55*6, random()<.21?white:ice, .035+random()**4*1.26,0,.98);
    }
  }
  return sky.mesh(`
    p.x += 11.*sin(time*.28+phase);
    p.y += 17.*sin(time*.21+phase);
  `,0);
}

export function createGround() {
  const ground = new THREE.Group();
  const dust = new Lights();
  // Sparkles near the focus plane stay small. The front and far edge
  // of the snow field dissolve into soft, much larger golden discs.
  for (let i=0; i<31500; i++) {
    const a = random()*TAU;
    const r = 320 + random()**1.6*2350;
    const x = r*Math.cos(a), z = r*Math.sin(a);
    const y = -1 + spread()*10;
    const edge = Math.min(1,(r-310)/167) * Math.min(1,(2720-r)/920);
    const focus = Math.abs(z-150)/748;
    const bokeh = focus>.69 && random()<.67;
    const size = bokeh ? (1+random()*8)*focus**1.28 : 1.4+random()**2*6.1;
    const power = bokeh ? (.003+.28*random()**5)/Math.max(1,focus) : .035 + random()**5*2.7;
    const color = random() < (z>650 ? .18 : .045) ? ice : (random()<.7 ? gold : warm);
    const fade = 1-THREE.MathUtils.smoothstep(z,1080,1900);
    dust.add(x,y,z,size,color,power*edge*fade,bokeh?2:0,.68);
  }
  for(let i=0; i<11500; i++) {
    const near = random()<.63;
    const x = (random()-.5)*3560;
    const z = near ? 460+spread()*245 : -1010+spread()*390;
    const y = spread()*14;
    const backlight = .21+.79*Math.cos(.003*x-1.54)**2;
    const s = random();
    const size = near ? 1.7+s**4*13 : 5+s**2*19;
    const power = near ? .075+random()**5*1.9 : .073+random()**3*.57;
    dust.add(x,y,z,size,random()<.21?warm:gold,power*backlight,near&&s<.68?0:2,.41);
  }
  for(let i=0; i<1300; i++) {
    const a = random()*TAU;
    const r = 196+random()*27;
    dust.add(Math.cos(a)*r,3+spread()*4,Math.sin(a)*r,1.8+random()*3,gold,.11+random()**6);
  }
  for(let i=0;i<230;i++){
    const x = (random()-.5)*3450, z = 1200+random()*1400;
    dust.add(x,spread()*66,z,8+random()**2*37,random()<.19?ice:gold,.002+random()**5*.07,2);
  }
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(116,191,47,80),
    new THREE.MeshBasicMaterial({color:0x0c0704}));
  plinth.position.y=20;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(192,1.35,6,100),
    new THREE.MeshBasicMaterial({color:0xa35c16}));
  rim.rotation.x = Math.PI/2;
  rim.position.y = 3;
  ground.add(dust.mesh(),plinth,rim);
  return ground;
}

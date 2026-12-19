import * as THREE from 'three';
import { createOptics } from './optics.js';
import { time, pixelScale } from './lights.js';
import { createFir } from './fir.js';
import { createGarland } from './garland.js';
import { createStar, createSky, createGround } from './night.js';
import { controls } from './controls.js';
import { initMusic } from './music.js';

const canvas = document.querySelector('canvas');
const replay = document.querySelector('#replay');
const greeting = replay.querySelector('svg');
function revealGreeting() {
  // A short breath between words, and a longer pause between lines.
  let delay = 160;
  const letters = greeting.querySelectorAll(':scope > g:not(.ornaments) > use');
  letters.forEach((letter, i) => {
    if (i === 5 || i === 17) delay += 100;
    if (i === 14) delay += 360;
    letter.style.setProperty('--delay', delay + 'ms');
    delay += 145;
  });
  greeting.querySelector('.ornaments').style.setProperty('--delay', delay + 'ms');
  greeting.classList.add('play');
}
replay.addEventListener('click', event => {
  if (event.detail) canvas.focus({preventScroll:true});
  for (const animation of greeting.getAnimations({subtree:true})) {
    animation.currentTime = 0;
    animation.play();
  }
});

const gl = canvas.getContext('webgl2',{alpha:false, antialias:false, powerPreference:'high-performance'});
if (!gl) {
  document.getElementById('error').hidden = false;
  revealGreeting();
} else {
  const renderer = new THREE.WebGLRenderer({canvas, context:gl, alpha:false});
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20,1,100,12000);
  const optics = createOptics(renderer);
  const orbit = controls(canvas);
  const star = createStar();
  const tree = new THREE.Group();
  tree.add(createFir(), createGarland(), star);
  scene.add(createSky(), createGround(), tree);

  const distance = 4800;
  let span, center, stretch;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(2.5,Math.max(1.3,devicePixelRatio),Math.sqrt(3000000/(w*h)));
    optics.resize(Math.round(w*ratio),Math.round(h*ratio));
    camera.aspect = w/h;
    span = Math.max(1613, 1080/camera.aspect);
    stretch = Math.min(1.22, (span/1613)**.58);
    tree.scale.y = stretch;
    star.scale.y = 1/Math.sqrt(stretch);
    center = 421 * stretch;
    camera.fov = THREE.MathUtils.radToDeg(2*Math.atan(span/(2*distance)));
    const wordWidth = Math.min(w*.938, 1080*h/span);
    replay.style.width = wordWidth+'px';
    replay.style.bottom = Math.max(.019*h, h*(.5-center/span)-wordWidth*326/1280-h*.048)+'px';
  }
  window.addEventListener('resize',resize);
  resize();

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.07,(now-last)/1000);
    last = now;
    if (!reduced.matches) time.value += dt;
    const {yaw,pitch,zoom} = orbit(dt);
    tree.rotation.y = yaw;
    // The topper swivels on its pin so that all five tips stay visible.
    star.rotation.y = -yaw + Math.sin(yaw)*.36;
    const angle = pitch - .039;
    const focus = center + Math.max(0,1-1/zoom)*170*stretch;
    camera.position.set(0,focus+distance*Math.sin(angle),distance*Math.cos(angle));
    camera.lookAt(0,focus,0);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    pixelScale.value = canvas.height*distance*zoom/span;
    if (replay.disabled !== (zoom > 1.14)) {
      replay.disabled = zoom > 1.14;
      replay.style.opacity = replay.disabled ? '0' : '1';
    }
    optics.draw(scene,camera);
    if (!greeting.classList.contains('play')) revealGreeting();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  initMusic(document.querySelector('#music'));
}

import { MathUtils } from 'three';

const AUTO_RATE = 2 * Math.PI / 60; // One revolution per minute.

export function controls(canvas) {
  const {clamp, damp} = MathUtils;
  const pointers = new Map();
  let target = 0, targetPitch = 0, targetZoom = 1;
  let yaw = 0, pitch = 0, zoom = 1;
  let auto = true, tap = null, lastTap = null;
  const sensitivity = () => 5.4 / Math.min(canvas.clientWidth, canvas.clientHeight*.77);
  const gap = () => {
    const [a,b] = pointers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  };
  function reset() {
    target = Math.round(yaw / (Math.PI*2)) * Math.PI*2;
    targetZoom = 1;
    targetPitch = 0;
  }
  function scale(factor) {
    targetZoom = clamp(targetZoom * factor, .7, 2.55);
  }
  function tilt(delta) {
    targetPitch = clamp(targetPitch+delta, -.056, .32);
  }

  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
    if (pointers.size === 1) target = yaw;
    tap = pointers.size===1 ? e : null;
  });
  canvas.addEventListener('pointermove', e => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    if (pointers.size===1) {
      const dx = e.x-old.x, dy = e.y-old.y;
      if (tap && Math.hypot(tap.x-e.x,tap.y-e.y)>6) tap = null;
      target += dx*sensitivity()/zoom;
      yaw = target;
      tilt(dy*sensitivity()*.23/zoom);
      pointers.set(e.pointerId,e);
    } else {
      const distance = gap();
      pointers.set(e.pointerId,e);
      if (distance>2) scale(gap()/distance);
    }
  });
  const release = e => {
    if (!pointers.delete(e.pointerId)) return;
    if (tap && e.timeStamp-tap.timeStamp<300 && e.type==='pointerup') {
      if (lastTap && e.timeStamp-lastTap.timeStamp<340 && Math.hypot(e.x-lastTap.x,e.y-lastTap.y)<35) {
        reset();
        lastTap = null;
      } else lastTap = e;
    }
    tap = null;
  };
  for (const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,release);
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    scale(Math.exp(-e.deltaY * (e.deltaMode === 1 ? .035 : .0013)));
  },{passive:false});
  window.addEventListener('keydown', e=>{
    if (e.ctrlKey || e.metaKey || e.altKey || (e.key === ' ' && e.target.tagName === 'BUTTON')) return;
    switch (e.key) {
      case 'ArrowLeft': target-=.18; break;
      case 'ArrowRight': target+=.18; break;
      case 'ArrowUp': tilt(.036); break;
      case 'ArrowDown': tilt(-.036); break;
      case '+': case '=': scale(1.1); break;
      case '-': scale(1/1.1); break;
      case ' ': if(!e.repeat) auto=!auto; break;
      case 'Home': case '0': reset(); break;
      default: return;
    }
    e.preventDefault();
  });
  return dt => {
    // Holding any pointer suspends rotation without changing the spacebar setting.
    if (auto && !pointers.size) {
      const turn = AUTO_RATE * dt;
      yaw += turn;
      target += turn;
    }
    yaw = damp(yaw,target,17,dt);
    pitch = damp(pitch,targetPitch,16,dt);
    zoom = damp(zoom,targetZoom,15,dt);
    return {yaw,pitch,zoom};
  };
}

import { createCarol } from './carol.js';

// A short stereo room tail softens the chimes. The dry track loops
// independently, so the reverb continues across the last bar.
export function connectCarol(context, track, output) {
  const source = context.createBufferSource();
  source.buffer = track;
  source.loop = true;
  source.connect(output);

  const room = context.createConvolver();
  const rate = context.sampleRate;
  const impulse = context.createBuffer(2, Math.floor(rate*2.7), rate);
  for (let ch=0; ch<2; ch++) {
    const data = impulse.getChannelData(ch);
    let noise = 0;
    for (let i=Math.floor(rate*.024); i<data.length; i++) {
      noise += .44*(Math.random()*2-1-noise);
      data[i] = noise * Math.exp(-i/(rate*.42));
    }
  }
  room.buffer = impulse;
  const wet = context.createGain();
  wet.gain.value = .52;
  source.connect(room).connect(wet).connect(output);
  source.start();
}

export function initMusic(button) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  let context;
  try {
    context = new Audio();
  } catch {
    return; // The card is still usable without an audio output.
  }
  const volume = context.createGain();
  volume.gain.value = 0;
  volume.connect(context.destination);
  let enabled = true;
  let pauseTimer, pendingTrack;

  function playing() {
    return enabled && !document.hidden && context.state === 'running';
  }
  function update() {
    const on = playing();
    if (on && pendingTrack) {
      connectCarol(context, pendingTrack, volume);
      pendingTrack = null;
    }
    button.setAttribute('aria-pressed',String(on));
    button.title = on ? '暂停背景音乐' : '播放背景音乐';
    volume.gain.setTargetAtTime(on ? .72 : 0, context.currentTime, on ? .085 : .018);
  }
  function resume() {
    clearTimeout(pauseTimer);
    if (enabled && !document.hidden && context.state !== 'running') {
      context.resume().catch(update);
    }
    update();
  }
  function pause() {
    update();
    clearTimeout(pauseTimer);
    pauseTimer = setTimeout(() => {
      if (!enabled || document.hidden) context.suspend().catch(update);
    }, 115);
  }

  // When autoplay is blocked, resume from a trusted gesture on the card.
  // An intentional pause must survive dragging and replaying the greeting.
  function unlock(event) {
    if (!enabled || playing() || button.contains(event.target)) return;
    resume();
  }
  for (const event of ['pointerdown','pointerup','keydown','click']) {
    document.addEventListener(event, unlock);
  }
  button.addEventListener('click', event => {
    enabled = !playing();
    if (enabled) resume();
    else pause();
    if (event.detail) document.querySelector('canvas').focus({preventScroll:true});
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else if (enabled) resume();
  });
  context.onstatechange = update;
  button.hidden = false;
  update();
  createCarol(context).then(track => {
    pendingTrack = track;
    update();
  });
}

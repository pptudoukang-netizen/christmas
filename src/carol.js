// A one-minute waltz in D major. Each bar has six eighth-note slots.
// Chords contain a bass note and four piano voices, in MIDI note numbers.
const D  = [38,57,62,66,69], AC = [37,57,61,64,69], Bm = [35,54,59,62,66];
const G  = [31,55,59,62,66], DF = [30,54,57,62,66], Em = [40,55,59,62,67];
const A  = [33,52,57,61,64], Fsm = [37,54,57,61,64], As = [33,52,57,62,64];
const bars = [
  [D,  [78, 0, 0,76,74, 0]], [AC, [76, 0,69, 0, 0,73]],
  [Bm, [74, 0,78, 0,81, 0]], [Fsm,[78, 0,76, 0, 0, 0]],
  [G,  [71, 0, 0,74,76, 0]], [DF, [78, 0,69, 0, 0,66]],
  [Em, [67, 0,71,74,73,71]], [A,  [69, 0, 0, 0,69,73]],

  [D,  [78, 0, 0,76,74, 0]], [AC, [76, 0,69, 0,73, 0]],
  [Bm, [74, 0,78, 0,81, 0]], [Fsm,[85, 0,81, 0, 0,78]],
  [G,  [79, 0, 0,78,76, 0]], [DF, [74, 0,69, 0, 0,66]],
  [Em, [67, 0,71, 0,76, 0]], [A,  [73, 0, 0, 0,69, 0]],

  [G,  [71, 0,74, 0,79, 0]], [A,  [81, 0, 0,79,76, 0]],
  [Fsm,[78, 0, 0,76,73, 0]], [Bm, [74, 0,71, 0, 0, 0]],
  [Em, [76, 0,79, 0,83, 0]], [DF, [81, 0,78, 0,74, 0]],
  [G,  [79, 0, 0,78,76,74]], [As, [76, 0, 0, 0,69,73]],

  [D,  [78, 0, 0,76,74, 0]], [AC, [76, 0,69, 0, 0,73]],
  [Bm, [74, 0,78, 0,81, 0]], [Fsm,[78, 0,76, 0, 0, 0]],
  [G,  [71, 0,74, 0,79, 0]], [A,  [76, 0, 0,74,73, 0]],
  [D,  [74, 0, 0, 0, 0, 0]], [D,  [ 0, 0, 0, 0,69,76]]
];

const rate = 24000;
const eighth = 60 / 96 / 2;
const tau = Math.PI * 2;

// Synthesize each instrument once, then pitch and pan it for each note.
function voice(note, seconds, attack, partials) {
  const samples = new Float32Array(seconds * rate);
  const angular = tau * 440 * 2 ** ((note-69)/12);
  for (const [ratio, gain, decay] of partials) {
    const step = angular * ratio / rate;
    const fall = Math.exp(-1/(rate*decay));
    let amplitude = gain;
    for (let i=0; i<samples.length; i++) {
      samples[i] += amplitude * Math.sin(step*i);
      amplitude *= fall;
    }
  }
  for (let i=0; i<samples.length; i++) {
    const t = i/rate;
    samples[i] *= (1 - Math.exp(-t/attack)) * Math.min(1,(seconds-t)*4);
  }
  return {samples,note};
}

export async function createCarol(context) {
  const piano = voice(57,4,.004,[
    [1,.67,.77], [1.003,.25,.66], [2.001,.45,.49], [3.005,.21,.36],
    [4.009,.16,.19], [5.015,.06,.13], [7.03,.08,.056], [9.06,.035,.037]
  ]);
  const chime = voice(76,4,.003,[
    [1,.65,.66], [1.003,.22,.8], [2,.27,.35], [3.01,.084,.22],
    [4.01,.05,.15], [5.41,.16,.11], [6.78,.076,.062]
  ]);
  const strings = voice(60,4,.41,[
    [.996,.42,4], [1.003,.48,4], [1.998,.23,3], [2.01,.19,3],
    [2.994,.18,2], [3.009,.11,2], [4.01,.093,1.5], [5.02,.05,1.8]
  ]);
  const length = rate * bars.length * 6 * eighth;
  const track = context.createBuffer(2, length, rate);
  const left = track.getChannelData(0), right = track.getChannelData(1);

  function play(instrument, pitch, when, power, pan, duration) {
    const {samples, note} = instrument;
    const step = 2 ** ((pitch-note)/12);
    const offset = Math.round(when*rate);
    const count = Math.min(Math.floor((samples.length-1)/step), Math.floor(duration*rate));
    const l = power*Math.sqrt(.5-pan/2), r = power*Math.sqrt(.5+pan/2);
    for (let i=0; i<count; i++) {
      const p = i*step, k = Math.floor(p);
      const v = samples[k]+(p-k)*(samples[k+1]-samples[k]);
      const value = v*Math.min(1,(count-i)/(rate*.42));
      // Fold ringing notes back into the start of the loop.
      const j = (offset+i)%length;
      left[j] += value*l;
      right[j] += value*r;
    }
  }

  for (const [bar, [chord, melody]] of bars.entries()) {
    // Yield between bars while the WebGL scene is starting up.
    await new Promise(resolve => setTimeout(resolve, 0));
    const start = bar * 6 * eighth;
    const swell = bar < 8 ? .82 : bar < 16 ? 1 : bar < 24 ? 1.1 : .88;
    const pattern = bar%2 ? [0,2,3,4,3,2] : [0,1,2,3,4,3];
    pattern.forEach((voice, i) => {
      const t = start + i*eighth + (i%2)*.012;
      if (bar < 30 || i < 3) {
        const strength = [1,.54,.68,.48,.55,.43][i];
        play(piano,chord[voice],t,.122*strength*swell,voice*.105-.29,i?1.58:2.35);
      }
      if (melody[i]) {
        const level = (i===0 ? .16 : i%2 ? .102 : .133) * (melody[i]>=81 ? .82 : 1);
        play(chime,melody[i],t+.012,level,.12,2.8);
        play(chime,melody[i],t+1.5*eighth,level*.112,-.44,1.6);
        play(piano,melody[i]-12,t,.063,-.12,1.32);
      }
    });
    for (let j=1; j<=3; j++) {
      play(strings,chord[j],start+j*.023,.046*swell,j===2 ? .52 : -.37,2.4);
    }
    if (bar%4===3 && bar!==31) {
      [2,3,4].forEach((v,i)=>play(chime,chord[v]+12,start+(3+i)*eighth,.045,-.58,2.2));
    }
    if (bar%8===0 || bar===30) {
      // A small cascade of high bells marks the beginning of each phrase.
      [2,3,4].forEach((v,i)=>play(chime,chord[v]+24,start+.06+i*.109,.025-i*.004,.62-i*.56,2.1));
    }
  }
  return track;
}

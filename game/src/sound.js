// Ember Isle's sounds: a tiny WebAudio synth, no audio files — just shaped
// tones and filtered noise. Every play function is guarded: with no
// AudioContext yet (or before the first user gesture) it simply does nothing,
// so sound can never break the game.

let soundCtx = null; // the shared AudioContext, created lazily on first use

function audio() {
  if (soundCtx !== null) {
    // Browsers start a fresh context suspended until a gesture; a suspended
    // context plays nothing, so wake it whenever a sound is asked for.
    if (soundCtx.state === 'suspended') soundCtx.resume().catch(() => {});
    return soundCtx;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    soundCtx = new AC();
  } catch {
    soundCtx = null;
  }
  return soundCtx;
}

// One oscillator that slides from one pitch to another while fading out.
function beep({ from, to, seconds, wave, level }) {
  const ac = audio();
  if (ac === null) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const now = ac.currentTime;
    osc.type = wave;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), now + seconds);
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + seconds);
  } catch {
    // Sound is decoration; never break the game for it.
  }
}

// A short burst of decaying white noise — the woody thock of an axe, the
// rustle of a build.
function thud(seconds, level) {
  const ac = audio();
  if (ac === null) return;
  try {
    const length = Math.floor(ac.sampleRate * seconds);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const gain = ac.createGain();
    gain.gain.value = level;
    src.connect(gain);
    gain.connect(ac.destination);
    src.start();
  } catch {
    // As above.
  }
}

export function playChop() {
  thud(0.07, 0.16);
  beep({ from: 210, to: 120, seconds: 0.07, wave: 'square', level: 0.05 });
}
export function playPickup() {
  beep({ from: 520, to: 880, seconds: 0.11, wave: 'sine', level: 0.12 });
}
export function playEat() {
  beep({ from: 300, to: 190, seconds: 0.13, wave: 'triangle', level: 0.14 });
}
export function playBuild() {
  beep({ from: 180, to: 320, seconds: 0.16, wave: 'triangle', level: 0.14 });
  thud(0.05, 0.08);
}
export function playHurt() {
  beep({ from: 220, to: 70, seconds: 0.22, wave: 'sawtooth', level: 0.13 });
}
export function playWolfDown() {
  beep({ from: 420, to: 60, seconds: 0.3, wave: 'sawtooth', level: 0.1 });
}
export function playDawn() {
  beep({ from: 392, to: 392, seconds: 0.12, wave: 'sine', level: 0.1 });
  setTimeout(() => beep({ from: 523, to: 523, seconds: 0.14, wave: 'sine', level: 0.1 }), 110);
  setTimeout(() => beep({ from: 659, to: 659, seconds: 0.2, wave: 'sine', level: 0.1 }), 230);
}

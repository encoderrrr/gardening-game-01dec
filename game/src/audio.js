// All sound is synthesized with WebAudio: no audio files, no network.
// A tiny synth: short blips and sweeps for garden events, plus a quiet
// morning pad with slow plucked notes and the odd bird chirp while the game
// is open. The context is created on the first user gesture, so browsers
// never block it.

const PENTATONIC = [261.63, 293.66, 329.63, 392, 440, 523.25];

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let pluckTimer = 0;
  let birdTimer = 0;
  let waterNode = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      startPad();
      return true;
    } catch {
      return false;
    }
  }

  /** Resume after a gesture (browsers start the context suspended). */
  function unlock() {
    if (ensure() && context.state === 'suspended') void context.resume();
  }

  function tone(freq, dur, type, vol, slideTo, delay = 0) {
    if (!ensure() || muted) return;
    const now = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + dur);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  function noiseBurst(dur, vol, cutoff) {
    if (!ensure() || muted) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.value = vol;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  function startPad() {
    // Two detuned warm sines through a slow-breathing gain: the morning hum.
    const gain = context.createGain();
    gain.gain.value = 0.04;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const oscA = context.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = 164.81;
    const oscB = context.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = 165.4;
    const lfo = context.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 0.015;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    oscA.start();
    oscB.start();
    lfo.start();
  }

  /** A soft plucked note now and then, and the odd bird chirp. */
  function tickAmbient(dt, playing) {
    if (!ensure() || muted || !playing) return;
    pluckTimer -= dt;
    if (pluckTimer <= 0) {
      pluckTimer = 2.4 + Math.random() * 1.8;
      const note = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
      tone(note, 1.2, 'triangle', 0.04);
    }
    birdTimer -= dt;
    if (birdTimer <= 0) {
      birdTimer = 5 + Math.random() * 7;
      const base = 1800 + Math.random() * 1200;
      tone(base, 0.09, 'sine', 0.05, base * 1.4);
      tone(base * 1.1, 0.08, 'sine', 0.04, base * 0.8, 0.12);
    }
  }

  /** Start the watering trickle; call stopWater when the can lifts. */
  function startWater() {
    if (!ensure() || muted || waterNode !== null) return;
    const length = context.sampleRate;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = context.createGain();
    gain.gain.value = 0.0;
    gain.gain.linearRampToValueAtTime(0.06, context.currentTime + 0.1);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
    waterNode = { source, gain };
  }

  function stopWater() {
    if (waterNode === null) return;
    const node = waterNode;
    waterNode = null;
    try {
      node.gain.gain.linearRampToValueAtTime(0, context.currentTime + 0.08);
      node.source.stop(context.currentTime + 0.12);
    } catch {
      // Already stopped.
    }
  }

  return {
    unlock,
    tickAmbient,
    startWater,
    stopWater,
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      if (muted) stopWater();
      return muted;
    },
    /** A seed goes in: a soft pop. */
    plant() {
      tone(300, 0.1, 'sine', 0.2, 520);
      noiseBurst(0.06, 0.08, 900);
    },
    /** A ripe crop is picked: a bright two-note chime. */
    harvest(star) {
      tone(659.25, 0.14, 'triangle', 0.2);
      tone(987.77, 0.2, 'triangle', 0.18, undefined, 0.08);
      if (star) tone(1318.5, 0.26, 'sine', 0.12, undefined, 0.16);
    },
    /** Coins land: a little clink. */
    coin() {
      tone(1174.66, 0.08, 'square', 0.06);
      tone(1567.98, 0.12, 'square', 0.05, undefined, 0.06);
    },
    /** A weed is pulled: a short tug. */
    weedPull() {
      noiseBurst(0.12, 0.14, 600);
      tone(220, 0.1, 'sawtooth', 0.06, 110);
    },
    /** The day ends: a gentle three-note birdsong phrase. */
    dayEnd() {
      tone(523.25, 0.14, 'triangle', 0.16);
      tone(659.25, 0.14, 'triangle', 0.16, undefined, 0.13);
      tone(783.99, 0.24, 'triangle', 0.16, undefined, 0.26);
    },
    /** Rain starts: soft patter. */
    rain() {
      noiseBurst(0.5, 0.1, 2400);
    },
    /** A new season: a rising four-note fanfare. */
    seasonUp() {
      const notes = [392, 523.25, 659.25, 783.99];
      notes.forEach((note, i) => tone(note, 0.18, 'triangle', 0.16, undefined, i * 0.11));
    },
    /** The final harvest: a warm closing phrase. */
    gameOver() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((note, i) => tone(note, 0.32, 'triangle', 0.16, undefined, i * 0.17));
    },
    start() {
      tone(523.25, 0.12, 'triangle', 0.16);
      tone(783.99, 0.18, 'triangle', 0.16, undefined, 0.1);
    },
  };
}

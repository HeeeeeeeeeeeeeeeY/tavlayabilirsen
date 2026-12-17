/**
 * Procedural Web Audio API sound effects synthesizer for Liar's Bar.
 * Requires no external audio assets and fails silently when audio is blocked or unsupported.
 */

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }

    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume().catch(() => {
        // Ignore autoplay policy rejections
      });
    }

    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function runAudio(enabled: boolean, effect: (ctx: AudioContext, now: number) => void): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    effect(ctx, ctx.currentTime);
  } catch {
    // Never throw on Web Audio restrictions or runtime failures
  }
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    channel[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

interface NoiseBurstOptions {
  startTime: number;
  duration: number;
  filterType: BiquadFilterType;
  startFreq: number;
  endFreq: number;
  q?: number;
  gain: number;
  attack?: number;
}

function triggerNoiseBurst(ctx: AudioContext, opts: NoiseBurstOptions): void {
  const {
    startTime,
    duration,
    filterType,
    startFreq,
    endFreq,
    q = 1,
    gain: peakGain,
    attack = 0.004,
  } = opts;

  const source = ctx.createBufferSource();
  source.buffer = createNoiseBuffer(ctx, duration + 0.02);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.setValueAtTime(q, startTime);
  filter.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

  const gainNode = ctx.createGain();
  const safeAttack = Math.min(attack, duration * 0.4);
  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.linearRampToValueAtTime(peakGain, startTime + safeAttack);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  source.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(ctx.destination);

  source.start(startTime);
  source.stop(startTime + duration + 0.01);
}

interface ToneOptions {
  startTime: number;
  duration: number;
  type: OscillatorType;
  startFreq: number;
  endFreq: number;
  gain: number;
  attack?: number;
  filterFreq?: number;
}

function triggerTone(ctx: AudioContext, opts: ToneOptions): void {
  const {
    startTime,
    duration,
    type,
    startFreq,
    endFreq,
    gain: peakGain,
    attack = 0.003,
    filterFreq,
  } = opts;

  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

  const gainNode = ctx.createGain();
  const safeAttack = Math.min(attack, duration * 0.4);
  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.linearRampToValueAtTime(peakGain, startTime + safeAttack);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  if (filterFreq !== undefined) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    osc.connect(filter);
    filter.connect(gainNode);
  } else {
    osc.connect(gainNode);
  }

  gainNode.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
}

/**
 * Fast paper-on-felt card slide sound using filtered white noise.
 */
export function playCardSlide(enabled = true): void {
  runAudio(enabled, (ctx, now) => {
    triggerNoiseBurst(ctx, {
      startTime: now,
      duration: 0.11,
      filterType: 'bandpass',
      startFreq: 1600,
      endFreq: 3400,
      q: 1.8,
      gain: 0.18,
      attack: 0.012,
    });
    triggerNoiseBurst(ctx, {
      startTime: now + 0.01,
      duration: 0.09,
      filterType: 'bandpass',
      startFreq: 750,
      endFreq: 1300,
      q: 1.1,
      gain: 0.08,
      attack: 0.01,
    });
  });
}

/**
 * Crisp card flip snap sound.
 */
export function playCardFlip(enabled = true): void {
  runAudio(enabled, (ctx, now) => {
    triggerNoiseBurst(ctx, {
      startTime: now,
      duration: 0.045,
      filterType: 'bandpass',
      startFreq: 2600,
      endFreq: 5200,
      q: 2.2,
      gain: 0.24,
      attack: 0.002,
    });
    triggerTone(ctx, {
      startTime: now,
      duration: 0.04,
      type: 'triangle',
      startFreq: 420,
      endFreq: 140,
      gain: 0.15,
      attack: 0.002,
    });
  });
}

/**
 * Deep low-frequency wooden table fist slam.
 */
export function playTableSlam(enabled = true): void {
  runAudio(enabled, (ctx, now) => {
    triggerTone(ctx, {
      startTime: now,
      duration: 0.24,
      type: 'sine',
      startFreq: 135,
      endFreq: 40,
      gain: 0.45,
      attack: 0.003,
    });
    triggerTone(ctx, {
      startTime: now,
      duration: 0.11,
      type: 'triangle',
      startFreq: 210,
      endFreq: 78,
      gain: 0.22,
      attack: 0.002,
    });
    triggerNoiseBurst(ctx, {
      startTime: now,
      duration: 0.065,
      filterType: 'lowpass',
      startFreq: 700,
      endFreq: 180,
      q: 0.9,
      gain: 0.28,
      attack: 0.002,
    });
  });
}

/**
 * Tense double hit followed by a dramatic dissonant bar chord when "LIAR!" is called.
 */
export function playLiarShout(enabled = true): void {
  runAudio(enabled, (ctx, now) => {
    // Double percussive tension hit
    for (const offset of [0, 0.11]) {
      const t = now + offset;
      triggerTone(ctx, {
        startTime: t,
        duration: 0.1,
        type: 'sine',
        startFreq: 125,
        endFreq: 46,
        gain: 0.34,
        attack: 0.002,
      });
      triggerNoiseBurst(ctx, {
        startTime: t,
        duration: 0.04,
        filterType: 'bandpass',
        startFreq: 1400,
        endFreq: 600,
        q: 1.5,
        gain: 0.18,
        attack: 0.002,
      });
    }

    // Dramatic minor/diminished tension chord
    const chordStart = now + 0.15;
    const chordFreqs = [146.83, 174.61, 207.65, 293.66]; // D3, F3, Ab3, D4
    const masterFilter = ctx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.Q.setValueAtTime(2.2, chordStart);
    masterFilter.frequency.setValueAtTime(2200, chordStart);
    masterFilter.frequency.exponentialRampToValueAtTime(380, chordStart + 0.65);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, chordStart);
    masterGain.gain.linearRampToValueAtTime(0.24, chordStart + 0.025);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, chordStart + 0.68);

    masterFilter.connect(masterGain);
    masterGain.connect(ctx.destination);

    for (const freq of chordFreqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, chordStart);
      osc.connect(masterFilter);
      osc.start(chordStart);
      osc.stop(chordStart + 0.7);
    }
  });
}

/**
 * Six rapid metallic ratchet clicks simulating a revolver cylinder spin.
 */
export function playCylinderSpin(enabled = true): void {
  runAudio(enabled, (ctx, now) => {
    const clickOffsets = [0, 0.046, 0.096, 0.152, 0.216, 0.292];
    for (let i = 0; i < clickOffsets.length; i++) {
      const t = now + clickOffsets[i];
      const baseFreq = 3600 + (i % 2) * 350;
      triggerNoiseBurst(ctx, {
        startTime: t,
        duration: 0.018,
        filterType: 'bandpass',
        startFreq: baseFreq,
        endFreq: baseFreq * 0.75,
        q: 4.5,
        gain: 0.18,
        attack: 0.001,
      });
      triggerTone(ctx, {
        startTime: t,
        duration: 0.022,
        type: 'triangle',
        startFreq: 2300,
        endFreq: 1450,
        gain: 0.1,
        attack: 0.001,
      });
    }
  });
}

/**
 * Dry metallic trigger/hammer click for an empty chamber.
 */
export function playDryClick(enabled = true): void {
  runAudio(enabled, (ctx, now) => {
    const parts = [0, 0.018];
    for (let i = 0; i < parts.length; i++) {
      const t = now + parts[i];
      const isHammer = i === 1;
      triggerNoiseBurst(ctx, {
        startTime: t,
        duration: isHammer ? 0.02 : 0.014,
        filterType: 'bandpass',
        startFreq: isHammer ? 4400 : 3400,
        endFreq: isHammer ? 2200 : 1900,
        q: 4.2,
        gain: isHammer ? 0.28 : 0.16,
        attack: 0.001,
      });
      triggerTone(ctx, {
        startTime: t,
        duration: 0.024,
        type: 'triangle',
        startFreq: isHammer ? 1950 : 1500,
        endFreq: 820,
        gain: isHammer ? 0.16 : 0.09,
        attack: 0.001,
      });
    }
  });
}

/**
 * Powerful low-frequency gunshot blast with decaying noise tail.
 */
export function playGunshotBang(enabled = true): void {
  runAudio(enabled, (ctx, now) => {
    // Sub-bass chamber punch
    triggerTone(ctx, {
      startTime: now,
      duration: 0.3,
      type: 'sine',
      startFreq: 170,
      endFreq: 32,
      gain: 0.55,
      attack: 0.002,
    });
    // Sharp mid crack
    triggerTone(ctx, {
      startTime: now,
      duration: 0.09,
      type: 'sawtooth',
      startFreq: 390,
      endFreq: 68,
      gain: 0.32,
      attack: 0.002,
    });
    // Powder blast + room decay
    triggerNoiseBurst(ctx, {
      startTime: now,
      duration: 0.65,
      filterType: 'lowpass',
      startFreq: 5600,
      endFreq: 240,
      q: 0.8,
      gain: 0.52,
      attack: 0.002,
    });
  });
}

/**
 * Dice rattling inside a leather cup.
 */
export function playDiceShake(enabled = true): void {
  runAudio(enabled, (ctx, now) => {
    const shakeOffsets = [0, 0.055, 0.108, 0.172, 0.232, 0.305];
    for (let i = 0; i < shakeOffsets.length; i++) {
      const t = now + shakeOffsets[i];
      // Muted leather cup thump
      triggerNoiseBurst(ctx, {
        startTime: t,
        duration: 0.036,
        filterType: 'bandpass',
        startFreq: 620 + (i % 3) * 80,
        endFreq: 420,
        q: 1.6,
        gain: 0.14,
        attack: 0.003,
      });
      // Ivory/bone dice clack
      triggerNoiseBurst(ctx, {
        startTime: t + 0.004,
        duration: 0.022,
        filterType: 'bandpass',
        startFreq: 2900 + (i % 2) * 550,
        endFreq: 1900,
        q: 3.0,
        gain: 0.13,
        attack: 0.001,
      });
      triggerTone(ctx, {
        startTime: t + 0.004,
        duration: 0.018,
        type: 'triangle',
        startFreq: 1650 + (i % 3) * 140,
        endFreq: 1050,
        gain: 0.07,
        attack: 0.001,
      });
    }
  });
}

/**
 * Warm tavern/bar victory chord (Cmaj9).
 */
export function playVictoryChord(enabled = true): void {
  runAudio(enabled, (ctx, now) => {
    const notes = [261.63, 329.63, 392.0, 493.88, 587.33]; // C4, E4, G4, B4, D5
    for (let i = 0; i < notes.length; i++) {
      const startTime = now + i * 0.04;
      const duration = 1.05 - i * 0.04;
      triggerTone(ctx, {
        startTime,
        duration,
        type: 'triangle',
        startFreq: notes[i],
        endFreq: notes[i],
        gain: 0.14,
        attack: 0.018,
        filterFreq: 2400,
      });
      triggerTone(ctx, {
        startTime,
        duration: duration * 0.85,
        type: 'sine',
        startFreq: notes[i] * 2,
        endFreq: notes[i] * 2,
        gain: 0.045,
        attack: 0.02,
      });
    }
  });
}

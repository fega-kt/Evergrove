const MUTE_STORAGE_KEY = 'hv_sfx_muted';

class CozySoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    if (typeof window !== 'undefined') {
      this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } else {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0');
    }
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playClick();
    }
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    ctx: AudioContext,
    {
      freq,
      endFreq,
      startOffset = 0,
      duration = 0.12,
      gain = 0.12,
      type = 'triangle',
    }: {
      freq: number;
      endFreq?: number;
      startOffset?: number;
      duration?: number;
      gain?: number;
      type?: OscillatorType;
    },
  ): void {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    {
      startOffset = 0,
      duration = 0.08,
      gain = 0.08,
      filterFreq = 900,
    }: {
      startOffset?: number;
      duration?: number;
      gain?: number;
      filterFreq?: number;
    },
  ): void {
    const now = ctx.currentTime + startOffset;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.2, now);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  /** Soft soil pat + cheerful warm sprout pop */
  playPlant(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx, { duration: 0.07, gain: 0.09, filterFreq: 620 });
    this.playTone(ctx, {
      freq: 290,
      endFreq: 440,
      startOffset: 0.03,
      duration: 0.1,
      gain: 0.12,
      type: 'sine',
    });
    this.playTone(ctx, {
      freq: 440,
      endFreq: 587,
      startOffset: 0.09,
      duration: 0.12,
      gain: 0.1,
      type: 'triangle',
    });
  }

  /** Crisp, uplifting cozy chime arpeggio for harvesting crops */
  playHarvest(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(ctx, {
        freq,
        startOffset: idx * 0.055,
        duration: 0.18,
        gain: idx === notes.length - 1 ? 0.14 : 0.11,
        type: 'triangle',
      });
    });
  }

  /** Soft brush/rustle for clearing weeds */
  playClear(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx, { duration: 0.09, gain: 0.11, filterFreq: 1150 });
    this.playTone(ctx, {
      freq: 220,
      endFreq: 310,
      startOffset: 0.02,
      duration: 0.09,
      gain: 0.08,
      type: 'sine',
    });
  }

  /** Warm coin/reward chime for shop, orders, and quest rewards */
  playCoin(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playTone(ctx, {
      freq: 880,
      startOffset: 0,
      duration: 0.1,
      gain: 0.1,
      type: 'sine',
    });
    this.playTone(ctx, {
      freq: 1318.5,
      startOffset: 0.075,
      duration: 0.2,
      gain: 0.12,
      type: 'triangle',
    });
  }

  /** Leafy woodland sparkle for foraging in the Eastern Forest */
  playForage(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx, { duration: 0.06, gain: 0.07, filterFreq: 1600 });
    this.playTone(ctx, {
      freq: 587.33,
      startOffset: 0.03,
      duration: 0.13,
      gain: 0.1,
      type: 'sine',
    });
    this.playTone(ctx, {
      freq: 880,
      startOffset: 0.1,
      duration: 0.18,
      gain: 0.11,
      type: 'triangle',
    });
  }

  /** Water plop + sparkle catch chime for Forest Lake fishing */
  playFishCatch(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playTone(ctx, {
      freq: 360,
      endFreq: 680,
      startOffset: 0,
      duration: 0.11,
      gain: 0.11,
      type: 'sine',
    });
    this.playNoiseBurst(ctx, { startOffset: 0.04, duration: 0.08, gain: 0.08, filterFreq: 1400 });
    this.playTone(ctx, {
      freq: 783.99,
      startOffset: 0.12,
      duration: 0.16,
      gain: 0.12,
      type: 'triangle',
    });
    this.playTone(ctx, {
      freq: 1174.66,
      startOffset: 0.2,
      duration: 0.22,
      gain: 0.12,
      type: 'triangle',
    });
  }

  playClick(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playTone(ctx, {
      freq: 660,
      endFreq: 820,
      duration: 0.06,
      gain: 0.07,
      type: 'sine',
    });
  }

  /** Only returns true if user has already unlocked Web Audio (safe for ambient sounds) */
  isAmbientReady(): boolean {
    return !this.muted && this.ctx !== null && this.ctx.state === 'running';
  }

  /** Cozy playful chicken "cục tác!" cluck */
  playChickenCluck(volumeScale = 1): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const syllables = [
      { offset: 0, startFreq: 640, peakFreq: 980, endFreq: 520, dur: 0.085, gain: 0.11 },
      { offset: 0.105, startFreq: 720, peakFreq: 1180, endFreq: 610, dur: 0.105, gain: 0.13 },
    ];
    for (const s of syllables) {
      const t0 = ctx.currentTime + s.offset;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const amp = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(s.startFreq, t0);
      osc.frequency.exponentialRampToValueAtTime(s.peakFreq, t0 + s.dur * 0.42);
      osc.frequency.exponentialRampToValueAtTime(s.endFreq, t0 + s.dur);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1050, t0);
      filter.Q.setValueAtTime(1.8, t0);

      const g = s.gain * volumeScale;
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.linearRampToValueAtTime(g, t0 + 0.015);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + s.dur);

      osc.connect(filter);
      filter.connect(amp);
      amp.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + s.dur + 0.02);
    }
  }

  /** Warm gentle cow "ùm bòòò~" moo */
  playCowMoo(volumeScale = 1): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const duration = 0.56;

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'triangle';

    oscA.frequency.setValueAtTime(128, t0);
    oscA.frequency.linearRampToValueAtTime(152, t0 + 0.18);
    oscA.frequency.exponentialRampToValueAtTime(108, t0 + duration);

    oscB.frequency.setValueAtTime(129.5, t0);
    oscB.frequency.linearRampToValueAtTime(153.5, t0 + 0.18);
    oscB.frequency.exponentialRampToValueAtTime(109, t0 + duration);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, t0);
    filter.frequency.linearRampToValueAtTime(480, t0 + 0.16);
    filter.frequency.exponentialRampToValueAtTime(210, t0 + duration);
    filter.Q.setValueAtTime(3.2, t0);

    const g = 0.095 * volumeScale;
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(g, t0 + 0.07);
    amp.gain.setValueAtTime(g * 0.9, t0 + duration * 0.6);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);

    oscA.start(t0);
    oscB.start(t0);
    oscA.stop(t0 + duration + 0.03);
    oscB.stop(t0 + duration + 0.03);
  }

  playAnimalSound(animalType: string, volumeScale = 1): void {
    if (animalType === 'cow') {
      this.playCowMoo(volumeScale);
    } else {
      this.playChickenCluck(volumeScale);
    }
  }
}

export const soundFx = new CozySoundEngine();

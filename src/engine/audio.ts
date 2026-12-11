// Procedural Web Audio API synthesizer for deep, dramatic gladiator warfare & stone destruction.
import type { WeaponType } from '../chess/engine';

class ArenaAudio {
  private ctx: AudioContext | null = null;
  private masterBus: GainNode | null = null;
  private muted = false;

  public setMuted(mute: boolean): void {
    this.muted = mute;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Warm low-shelf + limiter/compressor so deep war impacts hit hard without clipping
      const lowShelf = ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 130;
      lowShelf.gain.value = 4.5;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 12;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.22;

      const master = ctx.createGain();
      master.gain.value = 0.92;

      master.connect(lowShelf).connect(comp).connect(ctx.destination);
      this.masterBus = master;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.masterBus ? { ctx: this.ctx, out: this.masterBus } : null;
  }

  private createNoiseBuffer(ctx: AudioContext, duration: number, decayPow = 1.4): AudioBuffer {
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decayPow);
    }
    return buf;
  }

  private scheduleRubbleTumble(ctx: AudioContext, out: AudioNode, startAt: number, intensity = 1): void {
    // Cascading stone chunks & armor plates hitting the stone tiles
    const hits = [0.06, 0.14, 0.24, 0.37, 0.52];
    hits.forEach((offset, idx) => {
      const t = startAt + offset;
      const thud = ctx.createOscillator();
      const tGain = ctx.createGain();
      thud.type = 'triangle';
      const baseHz = 92 - idx * 8 + Math.random() * 14;
      thud.frequency.setValueAtTime(baseHz, t);
      thud.frequency.exponentialRampToValueAtTime(28, t + 0.11);
      tGain.gain.setValueAtTime(0.14 * intensity * Math.pow(0.82, idx), t);
      tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      thud.connect(tGain).connect(out);
      thud.start(t);
      thud.stop(t + 0.14);

      const grit = ctx.createBufferSource();
      grit.buffer = this.createNoiseBuffer(ctx, 0.12, 1.8);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 340 - idx * 35;
      filt.Q.value = 1.2;
      const gGain = ctx.createGain();
      gGain.gain.setValueAtTime(0.16 * intensity * Math.pow(0.84, idx), t);
      gGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      grit.connect(filt).connect(gGain).connect(out);
      grit.start(t);
    });
  }

  public playSelect(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(98, now + 0.065);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(out);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playFootstep(pitchVar = 1): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    // Deep armored stone boot stomp
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(72 * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(25, now + 0.1);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(out);
    osc.start(now);
    osc.stop(now + 0.12);

    // Muted grit crunch
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.055, 1.5);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 380 * pitchVar;
    filter.Q.value = 1.4;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.06, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    noise.connect(filter).connect(nGain).connect(out);
    noise.start(now);
  }

  public playWindup(weaponType: WeaponType): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    if (weaponType === 'sword') {
      // Slow low steel draw / heavy cloak air tension
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.42, 0.8);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(240, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + 0.38);
      filter.Q.value = 2.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.005, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      noise.connect(filter).connect(gain).connect(out);
      noise.start(now);
    } else if (weaponType === 'hammer') {
      // Heavy siege maul lift groan
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(64, now);
      osc.frequency.linearRampToValueAtTime(84, now + 0.48);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      gain.gain.setValueAtTime(0.004, now);
      gain.gain.linearRampToValueAtTime(0.13, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
      osc.connect(lp).connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.58);
    } else {
      // Ominous gathering storm pressure drone (deep sub swell)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(48, now);
      osc.frequency.exponentialRampToValueAtTime(98, now + 0.72);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(160, now);
      lp.frequency.exponentialRampToValueAtTime(420, now + 0.72);
      gain.gain.setValueAtTime(0.005, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.62);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      osc.connect(lp).connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.8);
    }
  }

  public playSwordStrike(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    // 1. Deep heavy execution impact thump (war weight, not tinny)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(108, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.36);
    subGain.gain.setValueAtTime(0.42, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(subGain).connect(out);
    sub.start(now);
    sub.stop(now + 0.4);

    // 2. Low-mid heavy iron blade clash (damped through lowpass, zero nursery bell peaks)
    [215, 322].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(860, now);
      lp.frequency.exponentialRampToValueAtTime(240, now + 0.32);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.78, now + 0.32);
      gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(lp).connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.36);
    });

    // 3. Heavy cleave air roar & stone crack
    const crack = ctx.createBufferSource();
    crack.buffer = this.createNoiseBuffer(ctx, 0.34, 1.4);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.34);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    crack.connect(filter).connect(nGain).connect(out);
    crack.start(now);

    // 4. Victim stone armor shattering across floor
    this.scheduleRubbleTumble(ctx, out, now, 0.95);
  }

  public playHammerSmash(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    // 1. Massive chest-thumping war hammer sub-impact
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(96, now);
    sub.frequency.exponentialRampToValueAtTime(20, now + 0.55);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    sub.connect(subGain).connect(out);
    sub.start(now);
    sub.stop(now + 0.6);

    // 2. Tectonic arena stone tremor tail
    const tremor = ctx.createOscillator();
    const tremorGain = ctx.createGain();
    tremor.type = 'triangle';
    tremor.frequency.setValueAtTime(52, now);
    tremor.frequency.exponentialRampToValueAtTime(18, now + 0.72);
    tremorGain.gain.setValueAtTime(0.32, now);
    tremorGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    tremor.connect(tremorGain).connect(out);
    tremor.start(now);
    tremor.stop(now + 0.78);

    // 3. Crushing boulder fracture roar
    const crunch = ctx.createBufferSource();
    crunch.buffer = this.createNoiseBuffer(ctx, 0.58, 1.35);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(580, now);
    filter.frequency.exponentialRampToValueAtTime(85, now + 0.58);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.42, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    crunch.connect(filter).connect(nGain).connect(out);
    crunch.start(now);

    // 4. Heavy shattered monolith rubble avalanche
    this.scheduleRubbleTumble(ctx, out, now, 1.35);
  }

  public playLightningSpell(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    // 1. Sharp atmospheric arc tear (filtered noise crack, no toy laser pitch)
    const crack = ctx.createBufferSource();
    crack.buffer = this.createNoiseBuffer(ctx, 0.14, 1.6);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1300, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    bp.Q.value = 1.1;
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.28, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    crack.connect(bp).connect(cGain).connect(out);
    crack.start(now);

    // 2. Deep sky-thunderclap sub-boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(105, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.65);
    subGain.gain.setValueAtTime(0.5, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    sub.connect(subGain).connect(out);
    sub.start(now);
    sub.stop(now + 0.72);

    // 3. Long rolling amphitheater thunder rumble
    const thunder = ctx.createBufferSource();
    thunder.buffer = this.createNoiseBuffer(ctx, 1.05, 1.15);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(640, now);
    lp.frequency.exponentialRampToValueAtTime(65, now + 1.05);
    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.42, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    thunder.connect(lp).connect(tGain).connect(out);
    thunder.start(now);

    // 4. Shattered charred stone crumbles hitting the floor
    this.scheduleRubbleTumble(ctx, out, now + 0.04, 1.1);
  }

  public playCheck(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    // Deep ominous war-horn fifth across the arena
    [110, 164.81].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now + i * 0.08);
      filter.frequency.linearRampToValueAtTime(340, now + i * 0.08 + 0.55);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);

      gain.gain.setValueAtTime(0.005, now + i * 0.08);
      gain.gain.linearRampToValueAtTime(0.13, now + i * 0.08 + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.62);

      osc.connect(filter).connect(gain).connect(out);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.64);
    });
  }

  public playVictory(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    // Somber ceremonial brass/horn triad
    [130.81, 164.81, 196.0, 261.63].forEach((freq, idx) => {
      const t = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.005, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);

      osc.connect(filter).connect(gain).connect(out);
      osc.start(t);
      osc.stop(t + 0.88);
    });
  }
}

export const arenaAudio = new ArenaAudio();

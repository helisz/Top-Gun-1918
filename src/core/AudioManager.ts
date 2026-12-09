/**
 * Procedural WebAudio synthesizer for Phase 1 MVP.
 * Handles iOS Safari audio unlock, sound throttling (40-50ms),
 * ascending pentatonic star pickup chimes, and slow-mo low-pass filtering.
 */
class AudioManagerImpl {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowPass: BiquadFilterNode | null = null;
  private unlocked = false;
  private muted = false;

  private lastPlayed: Record<string, number> = {};
  private starChain = 0;
  private starResetTimer = 0;

  // Pentatonic scale frequencies (C5, D5, E5, G5, A5, C6, D6, E6)
  private readonly starScale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  public unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.lowPass = this.ctx.createBiquadFilter();
    this.lowPass.type = 'lowpass';
    this.lowPass.frequency.value = 18000;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.35;

    this.lowPass.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.unlocked = true;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.35, this.ctx.currentTime, 0.03);
    }
  }

  public setSlowMoFilter(active: boolean): void {
    if (!this.lowPass || !this.ctx) return;
    const targetFreq = active ? 850 : 18000;
    this.lowPass.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.08);
  }

  private canPlay(key: string, cooldownMs: number): boolean {
    if (!this.ctx || !this.lowPass || this.muted) return false;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = performance.now();
    const prev = this.lastPlayed[key] ?? 0;
    if (now - prev < cooldownMs) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  public playGun(): void {
    if (!this.canPlay('gun', 55) || !this.ctx || !this.lowPass) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190 + Math.random() * 25, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.045);

    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

    osc.connect(gain);
    gain.connect(this.lowPass);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  public playHit(heavyArmor: boolean): void {
    if (!this.canPlay(heavyArmor ? 'ricochet' : 'hit', 42) || !this.ctx || !this.lowPass) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (heavyArmor) {
      // Metallic ricochet ping
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980 + Math.random() * 180, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.07);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    } else {
      // Crisp canvas/wood impact
      osc.type = 'square';
      osc.frequency.setValueAtTime(320 + Math.random() * 40, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.04);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    }

    osc.connect(gain);
    gain.connect(this.lowPass);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playUiClick(): void {
    if (!this.canPlay('uiClick', 40) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + 0.032);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.048);
  }

  public playUiDeny(): void {
    if (!this.canPlay('uiDeny', 80) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.08);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.095);
  }

  public playExplosion(large: boolean): void {
    if (!this.canPlay(large ? 'expLarge' : 'expSmall', large ? 80 : 50) || !this.ctx || !this.lowPass) return;
    const t = this.ctx.currentTime;
    const duration = large ? 0.38 : 0.2;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, large ? 1.5 : 2.1);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(large ? 520 : 880, t);
    filter.frequency.exponentialRampToValueAtTime(80, t + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(large ? 0.55 : 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.lowPass);
    noise.start(t);
  }

  public playBombDrop(): void {
    if (!this.ctx || !this.lowPass || this.muted) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.42);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.43);
    osc.connect(gain);
    gain.connect(this.lowPass);
    osc.start(t);
    osc.stop(t + 0.44);
  }

  public playNukeDetonation(): void {
    if (!this.ctx || !this.lowPass || this.muted) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    const t = this.ctx.currentTime;

    // 1. Sub-bass shockwave thump
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, t);
    sub.frequency.exponentialRampToValueAtTime(26, t + 1.15);
    subGain.gain.setValueAtTime(0.75, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
    sub.connect(subGain);
    subGain.connect(this.lowPass);
    sub.start(t);
    sub.stop(t + 1.38);

    // 2. Rolling 2.3s atmospheric nuclear roar
    const duration = 2.3;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 1.35);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1350, t);
    filter.frequency.exponentialRampToValueAtTime(110, t + duration);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.68, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.lowPass);
    noise.start(t);
  }

  public playStarPickup(): void {
    if (!this.ctx || !this.lowPass || this.muted) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = performance.now();
    if (now - this.starResetTimer > 650) {
      this.starChain = 0;
    }
    this.starResetTimer = now;

    const freq = this.starScale[Math.min(this.starChain, this.starScale.length - 1)];
    this.starChain++;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.09);

    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

    osc.connect(gain);
    gain.connect(this.lowPass);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playTelegraph(): void {
    if (!this.canPlay('telegraph', 180) || !this.ctx || !this.lowPass) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1150, t);
    osc.frequency.setValueAtTime(1480, t + 0.05);

    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    osc.connect(gain);
    gain.connect(this.lowPass);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  public playPlayerHurt(): void {
    if (!this.canPlay('hurt', 150) || !this.ctx || !this.lowPass) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.22);

    gain.gain.setValueAtTime(0.42, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

    osc.connect(gain);
    gain.connect(this.lowPass);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  private bgmMode: 'off' | 'menu' | 'combat' | 'boss' = 'off';
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  public setBgmMode(mode: 'off' | 'menu' | 'combat' | 'boss'): void {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (mode === 'off') return;
    this.bgmStep = 0;
    const stepMs = mode === 'boss' ? 190 : mode === 'combat' ? 240 : 420;
    this.bgmTimer = window.setInterval(() => this.tickBgm(), stepMs);
  }

  private tickBgm(): void {
    if (!this.ctx || !this.lowPass || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const step = this.bgmStep++;

    // Subtle vintage WWI brass bassline (D minor heroic march)
    const menuNotes = [146.83, 174.61, 220.0, 196.0, 146.83, 130.81, 146.83, 110.0];
    const combatNotes = [146.83, 146.83, 220.0, 196.0, 174.61, 164.81, 146.83, 130.81];
    const bossNotes = [110.0, 116.54, 146.83, 110.0, 130.81, 123.47, 110.0, 98.0];

    const seq = this.bgmMode === 'boss' ? bossNotes : this.bgmMode === 'combat' ? combatNotes : menuNotes;
    const freq = seq[step % seq.length];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = this.bgmMode === 'menu' ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);

    const vol = this.bgmMode === 'menu' ? 0.045 : 0.055;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (this.bgmMode === 'menu' ? 0.36 : 0.17));

    osc.connect(gain);
    gain.connect(this.lowPass);
    osc.start(t);
    osc.stop(t + 0.38);

    // Light snare march tap on combat/boss off-beats
    if (this.bgmMode !== 'menu' && step % 2 === 1) {
      const len = Math.floor(this.ctx.sampleRate * 0.045);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.035, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(g2);
      g2.connect(this.lowPass);
      src.start(t);
    }
  }

  public playSkill(): void {
    if (!this.canPlay('skill', 200) || !this.ctx || !this.lowPass) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(840, t + 0.18);

    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

    osc.connect(gain);
    gain.connect(this.lowPass);
    osc.start(t);
    osc.stop(t + 0.26);
  }
}

export const audioManager = new AudioManagerImpl();

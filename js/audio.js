// 効果音をすべてWebAudioで合成するモジュール（音声ファイル不要・軽量）
export class AudioSystem {
  constructor(volume = 0.75) {
    this.volume = volume;
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.ambient = null;
    this.footToggle = false;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 20;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      this.noiseBuffer = this.makeNoiseBuffer();
      return true;
    } catch (err) {
      console.warn('Audio initialization failed:', err);
      return false;
    }
  }

  makeNoiseBuffer() {
    const length = this.ctx.sampleRate * 1.0;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
  }

  get t() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  noise({ duration = 0.12, filter = 'bandpass', freq = 1200, q = 0.8, gain = 0.4, attack = 0.002, decay = 0.1, delay = 0 }) {
    if (!this.ctx) return;
    const t0 = this.t + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + duration + 0.05);
  }

  tone({ type = 'sine', f0 = 440, f1 = null, duration = 0.15, gain = 0.2, delay = 0, attack = 0.003 }) {
    if (!this.ctx) return;
    const t0 = this.t + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (f1 !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + duration);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  shoot(kind) {
    if (!this.ensure()) return;
    if (kind === 'smg') {
      this.noise({ duration: 0.07, filter: 'bandpass', freq: 1900, q: 0.7, gain: 0.22, decay: 0.055 });
      this.tone({ type: 'square', f0: 240, f1: 90, duration: 0.05, gain: 0.12 });
    } else if (kind === 'shotgun') {
      this.noise({ duration: 0.32, filter: 'lowpass', freq: 1100, q: 0.6, gain: 0.55, decay: 0.26 });
      this.tone({ type: 'sine', f0: 120, f1: 38, duration: 0.28, gain: 0.45 });
      this.noise({ duration: 0.1, filter: 'highpass', freq: 2600, gain: 0.12, decay: 0.08 });
    } else {
      this.noise({ duration: 0.16, filter: 'bandpass', freq: 1300, q: 0.9, gain: 0.34, decay: 0.12 });
      this.tone({ type: 'sine', f0: 210, f1: 60, duration: 0.12, gain: 0.3 });
    }
  }

  reload() {
    if (!this.ensure()) return;
    this.noise({ duration: 0.035, filter: 'highpass', freq: 2200, gain: 0.16, decay: 0.03 });
    this.noise({ duration: 0.05, filter: 'highpass', freq: 1600, gain: 0.2, decay: 0.045, delay: 0.32 });
    this.tone({ type: 'square', f0: 500, f1: 300, duration: 0.03, gain: 0.06, delay: 0.32 });
  }

  reloadDone() {
    if (!this.ensure()) return;
    this.noise({ duration: 0.04, filter: 'highpass', freq: 2600, gain: 0.18, decay: 0.035 });
    this.tone({ type: 'square', f0: 900, f1: 1300, duration: 0.04, gain: 0.07 });
  }

  empty() {
    if (!this.ensure()) return;
    this.tone({ type: 'square', f0: 700, f1: 500, duration: 0.03, gain: 0.06 });
  }

  hit(critical = false) {
    if (!this.ensure()) return;
    this.tone({ type: 'square', f0: critical ? 1750 : 1300, f1: critical ? 1200 : 950, duration: 0.05, gain: 0.13 });
    if (critical) this.tone({ type: 'sine', f0: 2400, f1: 1800, duration: 0.07, gain: 0.08, delay: 0.015 });
  }

  kill() {
    if (!this.ensure()) return;
    this.tone({ type: 'sawtooth', f0: 520, f1: 55, duration: 0.3, gain: 0.18 });
    this.noise({ duration: 0.25, filter: 'lowpass', freq: 900, gain: 0.22, decay: 0.2 });
  }

  hurt() {
    if (!this.ensure()) return;
    this.tone({ type: 'sine', f0: 150, f1: 48, duration: 0.3, gain: 0.4 });
    this.noise({ duration: 0.18, filter: 'lowpass', freq: 500, gain: 0.25, decay: 0.15 });
  }

  shieldHit() {
    if (!this.ensure()) return;
    this.tone({ type: 'triangle', f0: 2200, f1: 1200, duration: 0.12, gain: 0.12 });
    this.noise({ duration: 0.08, filter: 'highpass', freq: 3000, gain: 0.1, decay: 0.06 });
  }

  pickup() {
    if (!this.ensure()) return;
    this.tone({ type: 'sine', f0: 660, f1: 990, duration: 0.1, gain: 0.16 });
    this.tone({ type: 'sine', f0: 990, f1: 1480, duration: 0.12, gain: 0.12, delay: 0.08 });
  }

  waveStart() {
    if (!this.ensure()) return;
    const notes = [330, 440, 660];
    notes.forEach((f, i) => this.tone({ type: 'triangle', f0: f, f1: f * 1.01, duration: 0.25, gain: 0.12, delay: i * 0.12 }));
  }

  waveClear() {
    if (!this.ensure()) return;
    const notes = [660, 880, 1320];
    notes.forEach((f, i) => this.tone({ type: 'sine', f0: f, duration: 0.3, gain: 0.1, delay: i * 0.1 }));
  }

  victory() {
    if (!this.ensure()) return;
    const notes = [440, 554, 659, 880];
    notes.forEach((f, i) => this.tone({ type: 'triangle', f0: f, duration: 0.5, gain: 0.12, delay: i * 0.16 }));
  }

  gameOver() {
    if (!this.ensure()) return;
    const notes = [330, 262, 196, 130];
    notes.forEach((f, i) => this.tone({ type: 'sawtooth', f0: f, f1: f * 0.97, duration: 0.55, gain: 0.09, delay: i * 0.22 }));
  }

  footstep() {
    if (!this.ensure()) return;
    this.footToggle = !this.footToggle;
    this.noise({ duration: 0.06, filter: 'lowpass', freq: this.footToggle ? 380 : 320, gain: 0.045, decay: 0.05 });
  }

  land() {
    if (!this.ensure()) return;
    this.noise({ duration: 0.12, filter: 'lowpass', freq: 240, gain: 0.12, decay: 0.1 });
  }

  heartbeat() {
    if (!this.ensure()) return;
    this.tone({ type: 'sine', f0: 62, f1: 40, duration: 0.14, gain: 0.22 });
    this.tone({ type: 'sine', f0: 55, f1: 36, duration: 0.18, gain: 0.16, delay: 0.18 });
  }

  enemyShot() {
    if (!this.ensure()) return;
    this.tone({ type: 'sawtooth', f0: 900, f1: 260, duration: 0.16, gain: 0.08 });
  }

  startAmbient() {
    if (!this.ensure() || this.ambient) return;
    const ctx = this.ctx;
    const group = ctx.createGain();
    group.gain.value = 0.0001;
    group.gain.setTargetAtTime(0.05, ctx.currentTime, 1.2);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    filter.Q.value = 2;
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 55;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = 55.6;
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 60;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(group);
    group.connect(this.master);
    osc1.start();
    osc2.start();
    lfo.start();
    this.ambient = { group, osc1, osc2, lfo };
  }

  stopAmbient() {
    if (!this.ambient) return;
    const { group, osc1, osc2, lfo } = this.ambient;
    const t = this.t;
    group.gain.setTargetAtTime(0.0001, t, 0.3);
    setTimeout(() => {
      try {
        osc1.stop();
        osc2.stop();
        lfo.stop();
        group.disconnect();
      } catch (err) { /* already stopped */ }
    }, 1200);
    this.ambient = null;
  }

  duckAmbient(ducked) {
    if (!this.ambient) return;
    this.ambient.group.gain.setTargetAtTime(ducked ? 0.012 : 0.05, this.t, 0.2);
  }
}

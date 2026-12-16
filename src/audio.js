// Procedural Web Audio API synthesizer for driving, footsteps, horns, refuel, repair, stadium, and race feedback
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.screechSource = null;
    this.screechGain = null;
    this.screechFilter = null;
    this.started = false;
    this.stepTimer = 0;
  }

  unlock() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.started = true;
      this._setupEngineLoop();
      this._setupScreechLoop();
    } catch (_) {}
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
    if (this.screechGain && this.ctx) {
      this.screechGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  _setupEngineLoop() {
    const ctx = this.ctx;
    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc2 = ctx.createOscillator();
    this.engineFilter = ctx.createBiquadFilter();
    this.engineGain = ctx.createGain();

    this.engineOsc1.type = 'sawtooth';
    this.engineOsc2.type = 'triangle';
    this.engineOsc1.frequency.value = 52;
    this.engineOsc2.frequency.value = 104;

    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 260;

    this.engineGain.gain.value = 0;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(ctx.destination);

    this.engineOsc1.start();
    this.engineOsc2.start();
  }

  _setupScreechLoop() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.5;
    }
    this.screechSource = ctx.createBufferSource();
    this.screechSource.buffer = buffer;
    this.screechSource.loop = true;

    this.screechFilter = ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1150;
    this.screechFilter.Q.value = 6.5;

    this.screechGain = ctx.createGain();
    this.screechGain.gain.value = 0;

    this.screechSource.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(ctx.destination);
    this.screechSource.start();
  }

  updateDriving(active, speedRatio, turbo, drifting) {
    if (!this.started || !this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      this.screechGain.gain.setTargetAtTime(0, t, 0.06);
      return;
    }
    const baseFreq = 46 + speedRatio * 118 + (turbo ? 34 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(220 + speedRatio * 580 + (turbo ? 340 : 0), t, 0.06);
    this.engineGain.gain.setTargetAtTime(0.04 + speedRatio * 0.045, t, 0.08);

    const screechLevel = drifting && speedRatio > 0.18 ? Math.min(0.052, speedRatio * 0.062) : 0;
    this.screechGain.gain.setTargetAtTime(screechLevel, t, 0.04);
  }

  updateFootstep(moving, dt) {
    if (!moving || this.muted || !this.started || !this.ctx) {
      this.stepTimer = 0.15;
      return;
    }
    this.stepTimer -= dt;
    if (this.stepTimer <= 0) {
      this.stepTimer = 0.34;
      this._tone(125 + Math.random() * 25, 0.045, 'triangle', 0.024, 75);
    }
  }

  playHorn() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(340, 0.22, 'sawtooth', 0.055, 336);
    this._tone(425, 0.22, 'sawtooth', 0.045, 420);
  }

  playCoin() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(880, 0.09, 'sine', 0.065, 1320);
    setTimeout(() => this._tone(1320, 0.14, 'sine', 0.055, 1560), 65);
  }

  playDoor() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(392, 0.12, 'triangle', 0.06, 523);
    setTimeout(() => this._tone(523, 0.16, 'triangle', 0.05, 659), 90);
  }

  playStunt() {
    if (this.muted || !this.started || !this.ctx) return;
    [523, 659, 784, 1046].forEach((freq, i) => {
      setTimeout(() => this._tone(freq, 0.14, 'triangle', 0.06, freq * 1.04), i * 55);
    });
  }

  playTurboBurst() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(180, 0.28, 'sawtooth', 0.05, 420);
  }

  playRepair() {
    if (this.muted || !this.started || !this.ctx) return;
    [320, 480, 340, 620].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.09, 'square', 0.035, f * 1.15), i * 80);
    });
  }

  playRefuel() {
    if (this.muted || !this.started || !this.ctx) return;
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.11, 'sine', 0.045, f * 1.05), i * 75);
    });
  }

  playCrash(severity = 0.6) {
    if (this.muted || !this.started || !this.ctx) return;
    const s = Math.max(0.25, Math.min(1.2, severity));
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Deep chassis thud
    this._tone(95 + (1 - s) * 25, 0.22 * s + 0.08, 'sawtooth', 0.085 * s, 32);
    this._tone(165, 0.14, 'triangle', 0.055 * s, 54);
    // Metallic sheet-metal crunch burst (filtered noise)
    try {
      const dur = 0.18 + s * 0.16;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.35));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 920 + s * 600;
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.085 * s, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(t);
    } catch (_) {}
  }

  playScrape() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(340 + Math.random() * 140, 0.07, 'sawtooth', 0.022, 190);
  }

  playEngineStall() {
    if (this.muted || !this.started || !this.ctx) return;
    [120, 88, 62, 42].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.11, 'sawtooth', 0.055, f * 0.55), i * 110);
    });
  }

  playKick() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(160, 0.08, 'triangle', 0.07, 65);
  }

  playGoal() {
    if (this.muted || !this.started || !this.ctx) return;
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.18, 'triangle', 0.065, f * 1.02), i * 70);
    });
  }

  playRaceBeep(high = false) {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(high ? 988 : 523, high ? 0.28 : 0.14, 'square', 0.05, high ? 988 : 523);
  }

  playLatch() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(130, 0.07, 'triangle', 0.06, 70);
  }

  playSit() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(160, 0.08, 'sine', 0.04, 110);
  }

  playBell() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(1580, 0.16, 'sine', 0.055, 1560);
    setTimeout(() => this._tone(2120, 0.18, 'sine', 0.045, 2100), 80);
  }

  playSplash() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(280, 0.18, 'triangle', 0.05, 95);
    setTimeout(() => this._tone(420, 0.14, 'sine', 0.04, 180), 60);
  }

  playHammer() {
    if (this.muted || !this.started || !this.ctx) return;
    [0, 140, 280].forEach((d) => {
      setTimeout(() => this._tone(210, 0.09, 'square', 0.045, 90), d);
    });
  }

  playElevator() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(784, 0.18, 'sine', 0.05, 784);
    setTimeout(() => this._tone(1046, 0.28, 'sine', 0.055, 1046), 140);
  }

  playBeep(ok = true) {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(ok ? 920 : 280, 0.16, 'sine', 0.05, ok ? 1180 : 220);
  }

  updateBoat(active, speedRatio) {
    if (!this.started || !this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      this.screechGain.gain.setTargetAtTime(0, t, 0.06);
      return;
    }
    const base = 36 + speedRatio * 55;
    this.engineOsc1.frequency.setTargetAtTime(base, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(base * 1.5, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(160 + speedRatio * 280, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.035 + speedRatio * 0.038, t, 0.1);
    this.screechGain.gain.setTargetAtTime(0, t, 0.06);
  }

  updateFlight(active, speedRatio, isJet) {
    if (!this.started || !this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      this.screechGain.gain.setTargetAtTime(0, t, 0.06);
      return;
    }
    const base = isJet ? (78 + speedRatio * 145) : (48 + speedRatio * 75);
    this.engineOsc1.frequency.setTargetAtTime(base, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(base * (isJet ? 1.5 : 2.0), t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(isJet ? (400 + speedRatio * 950) : (260 + speedRatio * 420), t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.045 + speedRatio * 0.04, t, 0.1);
    this.screechGain.gain.setTargetAtTime(0, t, 0.06);
  }

  _tone(freq, dur, type, vol, endFreq) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}

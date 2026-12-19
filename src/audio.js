// Procedural Web Audio API synthesizer: 6-speed manual transmission engine audio,
// per-class vehicle acoustics, 6 copyright-free FM radio stations + Human DJ voice synthesis
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineSub = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.engineShaper = null;
    this.screechSource = null;
    this.screechGain = null;
    this.screechFilter = null;

    // Manual gearbox state
    this.currentGear = 1;
    this.smoothRpm = 0.22;
    this.shiftCutTimer = 0;

    // Siren & Helicopter loops
    this.sirenOsc = null;
    this.sirenGain = null;
    this.heliOsc = null;
    this.heliGain = null;
    this.heliFilter = null;

    // FM Radio State (0 = Off, 1..6 = Stations)
    this.radioStation = 0;
    this.radioBeatTimer = 0;
    this.radioStep = 0;
    this.radioPhrase = 0;
    this.djTimer = 14;
    this.djDuckTimer = 0;
    this.djIdx = 0;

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
      this._setupPoliceLoops();
    } catch (_) {}
  }

  setMuted(m) {
    this.muted = !!m;
    const t = this.ctx ? this.ctx.currentTime : 0;
    if (this.engineGain && this.ctx) this.engineGain.gain.setTargetAtTime(0, t, 0.05);
    if (this.screechGain && this.ctx) this.screechGain.gain.setTargetAtTime(0, t, 0.05);
    if (this.sirenGain && this.ctx) this.sirenGain.gain.setTargetAtTime(0, t, 0.05);
    if (this.heliGain && this.ctx) this.heliGain.gain.setTargetAtTime(0, t, 0.05);
    if (this.muted && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  _makeWarmCurve() {
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * 1.9);
    }
    return curve;
  }

  _setupEngineLoop() {
    const ctx = this.ctx;
    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc2 = ctx.createOscillator();
    this.engineSub = ctx.createOscillator();
    this.engineShaper = ctx.createWaveShaper();
    this.engineFilter = ctx.createBiquadFilter();
    this.engineGain = ctx.createGain();
    const osc2Gain = ctx.createGain();
    const subGain = ctx.createGain();

    this.engineOsc1.type = 'sawtooth';
    this.engineOsc2.type = 'triangle';
    this.engineSub.type = 'sine';
    this.engineOsc1.frequency.value = 52;
    this.engineOsc2.frequency.value = 104;
    this.engineSub.frequency.value = 26;

    osc2Gain.gain.value = 0.58;
    subGain.gain.value = 0.95;

    this.engineShaper.curve = this._makeWarmCurve();
    this.engineShaper.oversample = '2x';

    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineFilter.Q.value = 1.65;
    this.engineGain.gain.value = 0;

    this.engineOsc1.connect(this.engineShaper);
    this.engineOsc2.connect(osc2Gain);
    osc2Gain.connect(this.engineShaper);
    this.engineSub.connect(subGain);
    subGain.connect(this.engineShaper);

    this.engineShaper.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(ctx.destination);

    this.engineOsc1.start();
    this.engineOsc2.start();
    this.engineSub.start();
  }

  _setupScreechLoop() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
    this.screechSource = ctx.createBufferSource();
    this.screechSource.buffer = buffer;
    this.screechSource.loop = true;

    this.screechFilter = ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1150;
    this.screechFilter.Q.value = 6.0;

    this.screechGain = ctx.createGain();
    this.screechGain.gain.value = 0;

    this.screechSource.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(ctx.destination);
    this.screechSource.start();
  }

  _setupPoliceLoops() {
    const ctx = this.ctx;
    // Soft, melodic lowpass-filtered dual-tone European/US police siren (zero harsh "diiiid" shriek!)
    this.sirenOsc = ctx.createOscillator();
    this.sirenOsc.type = 'sine';
    this.sirenOsc.frequency.value = 460;
    this.sirenHarm = ctx.createOscillator();
    this.sirenHarm.type = 'triangle';
    this.sirenHarm.frequency.value = 230;
    this.sirenFilter = ctx.createBiquadFilter();
    this.sirenFilter.type = 'lowpass';
    this.sirenFilter.frequency.value = 680;
    this.sirenFilter.Q.value = 0.7;
    this.sirenGain = ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenHarmGain = ctx.createGain();
    this.sirenHarmGain.gain.value = 0.25;
    this.sirenOsc.connect(this.sirenFilter);
    this.sirenHarm.connect(this.sirenHarmGain);
    this.sirenHarmGain.connect(this.sirenFilter);
    this.sirenFilter.connect(this.sirenGain);
    this.sirenGain.connect(ctx.destination);
    this.sirenOsc.start();
    this.sirenHarm.start();

    this.heliOsc = ctx.createOscillator();
    this.heliOsc.type = 'triangle';
    this.heliOsc.frequency.value = 24;
    this.heliFilter = ctx.createBiquadFilter();
    this.heliFilter.type = 'lowpass';
    this.heliFilter.frequency.value = 115;
    this.heliGain = ctx.createGain();
    this.heliGain.gain.value = 0;
    this.heliOsc.connect(this.heliFilter);
    this.heliFilter.connect(this.heliGain);
    this.heliGain.connect(ctx.destination);
    this.heliOsc.start();

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        this._cachedVoices = window.speechSynthesis.getVoices() || [];
        if (typeof window.speechSynthesis.addEventListener === 'function') {
          window.speechSynthesis.addEventListener('voiceschanged', () => {
            try { this._cachedVoices = window.speechSynthesis.getVoices() || []; } catch (_) {}
          });
        }
      } catch (_) {}
    }
  }

  _pickNaturalVoice(preferFemale = false) {
    if (typeof window === 'undefined' || !window.speechSynthesis) return null;
    try {
      const voices = (window.speechSynthesis.getVoices && window.speechSynthesis.getVoices().length)
        ? window.speechSynthesis.getVoices()
        : (this._cachedVoices || []);
      const en = voices.filter((v) => /^en[-_]?/i.test(v.lang) && !/compact|espeak|festival|eloquence|robot/i.test(v.name));
      if (!en.length) return null;
      const score = (v) => {
        let s = 0;
        const n = v.name || '';
        if (/natural|neural|online/i.test(n)) s += 50;
        if (/google (us|uk) english/i.test(n)) s += 35;
        if (/samantha|ava|allison|susan|karen|moira|aria|jenny|libby|sonia/i.test(n)) s += preferFemale ? 40 : 12;
        if (/daniel|alex|oliver|tom|ryan|guy|davis|andrew|brian|george/i.test(n)) s += preferFemale ? 12 : 40;
        if (/en[-_](US|GB|AU|CA)/i.test(v.lang)) s += 10;
        if (!v.localService) s += 8;
        return s;
      };
      en.sort((a, b) => score(b) - score(a));
      return en[0] || null;
    } catch (_) {
      return null;
    }
  }

  updatePoliceAudio(sirenActive, sirenProximity, heliActive, elapsed) {
    if (!this.started || !this.ctx || !this.sirenGain) return;
    const t = this.ctx.currentTime;
    // Calm duty-cycle: soft melodic Hi-Lo siren plays ~3.4s then rests silently for ~5.6s!
    const cycle = elapsed % 9.0;
    const inBurst = cycle < 3.4;
    if (this.muted || !sirenActive || !inBurst) {
      this.sirenGain.gain.setTargetAtTime(0, t, 0.25);
    } else {
      const fadeEnv = cycle < 0.35 ? cycle / 0.35 : (cycle > 2.9 ? Math.max(0, (3.4 - cycle) / 0.5) : 1);
      const phase = (elapsed * 1.05) % 2;
      const isHi = phase < 1;
      const targetFreq = (isHi ? 500 : 385) + Math.sin(elapsed * 2.0) * 4;
      this.sirenOsc.frequency.setTargetAtTime(targetFreq, t, 0.08);
      if (this.sirenHarm) this.sirenHarm.frequency.setTargetAtTime(targetFreq * 0.5, t, 0.08);
      const gentleVol = (0.0045 + Math.max(0, Math.min(1, sirenProximity)) * 0.008) * fadeEnv;
      this.sirenGain.gain.setTargetAtTime(gentleVol, t, 0.16);
    }

    if (this.muted || !heliActive) {
      this.heliGain.gain.setTargetAtTime(0, t, 0.18);
    } else {
      const chop = 0.0055 + Math.abs(Math.sin(elapsed * 12)) * 0.008;
      this.heliOsc.frequency.setTargetAtTime(21 + Math.sin(elapsed * 2.0) * 1.5, t, 0.08);
      this.heliGain.gain.setTargetAtTime(chop, t, 0.06);
    }
  }

  playMissileLaunch() {
    if (this.muted || !this.started || !this.ctx) return;
    this._noiseHit(0.28, 950, 0.045);
    this._tone(210, 0.24, 'triangle', 0.032, 95);
  }

  _speakDj(line) {
    if (this.muted || !line || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      const synth = window.speechSynthesis;
      if (synth.speaking) return;
      const utter = new SpeechSynthesisUtterance(line);
      const preferFemale = this.radioStation === 3 || this.radioStation === 4;
      const best = this._pickNaturalVoice(preferFemale);
      if (best) utter.voice = best;
      utter.lang = best?.lang || 'en-US';
      utter.rate = 0.96;
      utter.pitch = preferFemale ? 1.02 : 0.96;
      utter.volume = 0.48;
      this.djDuckTimer = Math.min(6.0, Math.max(2.6, line.length * 0.065));
      utter.onend = () => { this.djDuckTimer = 0; };
      utter.onerror = () => { this.djDuckTimer = 0; };
      synth.speak(utter);
    } catch (_) {}
  }

  setRadioStation(idx, announce = true) {
    this.radioStation = ((idx % 7) + 7) % 7;
    this.radioStep = 0;
    this.radioPhrase = 0;
    this.radioBeatTimer = 0;
    this.djTimer = 18 + Math.random() * 10;
    if (this.radioStation === 0) {
      this.djDuckTimer = 0;
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (_) {}
      }
      return;
    }
    if (announce && !this.muted && this.started) {
      const stationIntros = {
        1: '101.4 Novaterra Synthwave. Original midnight grooves, commercial free.',
        2: '94.8 Apex Beats. High tempo racing electronics across the republic.',
        3: '88.2 Velvet Lounge. Smooth chords with DJ Maya in the studio.',
        4: '98.6 Coastal Sunset FM. Island rhythms all the way to Coral Atoll.',
        5: '105.5 Alpine Rock. Live driving riffs from Timberpeak Peak.',
        6: '91.0 Novaterra News and Talk. Live traffic, weather, and city updates.',
      };
      this._speakDj(stationIntros[this.radioStation]);
    }
  }

  updateRadio(dt, canPlay) {
    if (!this.started || !this.ctx || this.muted || !canPlay || this.radioStation === 0) return;

    if (this.djDuckTimer > 0) this.djDuckTimer = Math.max(0, this.djDuckTimer - dt);
    this.djTimer -= dt;
    if (this.djTimer <= 0) {
      this.djTimer = this.radioStation === 6 ? 12 : 24 + Math.random() * 10;
      const lines = [
        'Traffic check: highways between Capital, Nurburg Apex Ring, and Emerald Port are flowing smoothly.',
        'Need quick cash? Pick up fares in Metro Cab zero seven or deliver express courier cargo via Missions.',
        'This is DJ Leo on Novaterra Public Radio. All tracks are one hundred percent original studio sessions!',
        'Weather forecast across Timberpeak Alps and Sunvale Resort: bright skies and ideal driving grip.',
        'VoltFuel stations are now open in every major mainland city across the Republic.',
        'Heads up motorists: Nurburg Apex Ring has been expanded for longer endurance sprints!',
      ];
      this._speakDj(lines[this.djIdx % lines.length]);
      this.djIdx += 1;
    }

    const stepLens = [0.22, 0.19, 0.155, 0.26, 0.20, 0.17, 0.28];
    const stepLen = stepLens[this.radioStation] || 0.2;
    this.radioBeatTimer += dt;
    if (this.radioBeatTimer < stepLen) return;
    this.radioBeatTimer -= stepLen;

    const step = this.radioStep % 32;
    if (step === 0) this.radioPhrase = (this.radioPhrase + 1) % 4;
    this.radioStep += 1;

    const duck = this.djDuckTimer > 0 ? 0.32 : 1.0;

    if (this.radioStation === 1) {
      // 101.4 Novaterra Synthwave (32-step shifting chord progressions)
      const roots = [110, 130.8, 98, 146.8];
      const r = roots[Math.floor(step / 8) % roots.length];
      const melodyA = [440, 523.25, 659.25, 587.3, 440, 659.25, 784, 659.25];
      const melodyB = [523.25, 587.3, 659.25, 784, 880, 784, 659.25, 523.25];
      const mel = this.radioPhrase % 2 === 0 ? melodyA : melodyB;
      if (step % 2 === 0) this._tone(r, 0.17, 'sawtooth', 0.022 * duck, r * 0.99);
      if (step % 4 === 0) this._tone(68, 0.09, 'sine', 0.044 * duck, 32);
      if (step % 8 === 4) this._noiseHit(0.08, 1600, 0.024 * duck);
      if (step % 2 === 1) this._noiseHit(0.03, 5200, 0.01 * duck);
      this._tone(mel[step % mel.length], 0.15, 'triangle', 0.018 * duck);
    } else if (this.radioStation === 2) {
      // 94.8 Apex Turbo Beats (Energetic Electronic Racing)
      const bassNotes = [130.8, 130.8, 164.8, 196, 146.8, 146.8, 174.6, 220];
      const arp = [523.2, 659.2, 784, 1046.5, 784, 659.2, 587.3, 784];
      if (step % 4 === 0) this._tone(78, 0.09, 'sine', 0.05 * duck, 30);
      if (step % 4 === 2) this._noiseHit(0.035, 6200, 0.016 * duck);
      if (step % 8 === 4) this._noiseHit(0.075, 2100, 0.024 * duck);
      this._tone(bassNotes[Math.floor(step / 4) % bassNotes.length], 0.12, 'triangle', 0.022 * duck);
      if (step % 2 === 0 || this.radioPhrase >= 2) {
        this._tone(arp[(step + this.radioPhrase * 2) % arp.length], 0.11, 'sine', 0.016 * duck);
      }
    } else if (this.radioStation === 3) {
      // 88.2 Velvet Lounge (Smooth Rhodes Chords + Walking Bass)
      const chords = [
        [261.6, 329.6, 392, 493.8],
        [220, 261.6, 329.6, 392],
        [174.6, 220, 261.6, 349.2],
        [196, 246.9, 293.6, 392],
      ];
      const ch = chords[Math.floor(step / 8) % chords.length];
      if (step % 8 === 0) {
        ch.forEach((f) => this._tone(f, 0.52, 'sine', 0.014 * duck));
      }
      if (step % 2 === 0) {
        const walk = [1, 1.12, 1.25, 1.5][(step >> 1) % 4];
        this._tone(ch[0] * 0.5 * walk, 0.24, 'triangle', 0.022 * duck);
      }
      if (step % 4 === 2) this._noiseHit(0.025, 4400, 0.008 * duck);
    } else if (this.radioStation === 4) {
      // 98.6 Coastal Sunset FM (Sunny Island Groove)
      const chords = [
        [293.6, 369.9, 440],
        [246.9, 293.6, 369.9],
        [220, 277.2, 329.6],
        [196, 246.9, 293.6],
      ];
      const ch = chords[Math.floor(step / 8) % chords.length];
      if (step % 4 === 2) {
        ch.forEach((f) => this._tone(f, 0.14, 'triangle', 0.012 * duck));
      }
      if (step % 4 === 0) this._tone(ch[0] * 0.5, 0.2, 'sine', 0.032 * duck, ch[0] * 0.48);
      if (step % 8 === 3 || step % 8 === 6) {
        this._tone(ch[2] * 2, 0.18, 'sine', 0.018 * duck);
      }
    } else if (this.radioStation === 5) {
      // 105.5 Alpine Indie Rock (Driving Bass & Power Riffs)
      const riff = [164.8, 164.8, 196, 220, 146.8, 146.8, 196, 174.6];
      const base = riff[Math.floor(step / 4) % riff.length];
      if (step % 4 === 0) this._tone(72, 0.08, 'sine', 0.045 * duck, 34);
      if (step % 8 === 4) this._noiseHit(0.09, 1750, 0.028 * duck);
      this._tone(base, 0.14, 'sawtooth', 0.018 * duck, base * 0.99);
      if (step % 2 === 0) {
        this._tone(base * 2, 0.12, 'triangle', 0.016 * duck);
        this._tone(base * 3, 0.12, 'triangle', 0.01 * duck);
      }
    } else if (this.radioStation === 6) {
      // 91.0 Talk & Ambient News Bed
      const pad = [220, 277.2, 329.6];
      if (step % 16 === 0) pad.forEach((f) => this._tone(f, 0.6, 'sine', 0.009 * duck));
      if (step % 8 === 0) this._tone(110, 0.35, 'triangle', 0.014 * duck);
    }
  }

  _playGearShiftPop(isSupercar = false) {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(isSupercar ? 92 : 68, 0.075, 'triangle', isSupercar ? 0.048 : 0.026, 36);
    if (isSupercar) this._noiseHit(0.055, 760, 0.026);
  }

  updateDriving(active, speedRatio, drifting, variant = 'sedan') {
    if (!this.started || !this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      this.screechGain.gain.setTargetAtTime(0, t, 0.06);
      this.currentGear = 1;
      this.smoothRpm = 0.22;
      return;
    }

    const sr = Math.max(0, Math.min(1.15, speedRatio));
    const isF1 = variant === 'f1';
    const isSuper = variant === 'lamborghini' || variant === 'koenigsegg' || variant === 'mclaren' || variant === 'hyper' || variant === 'cyber';
    const isHeavyTruck = variant === 'truck_fuel' || variant === 'truck_log' || variant === 'bus';
    const isTruck = variant === 'monster' || variant === 'g6x6' || variant === 'jeep' || variant === 'raptor' || variant === 'suv';
    const isKart = variant === 'kart';

    // Real 6-speed manual transmission RPM + gear ratios!
    const gearMax = [0.18, 0.34, 0.52, 0.70, 0.86, 1.12];
    const prevGear = this.currentGear;
    if (this.currentGear < 6 && sr > gearMax[this.currentGear - 1]) {
      this.currentGear += 1;
      this.shiftCutTimer = 0.085;
      this._playGearShiftPop(isSuper || isF1);
    } else if (this.currentGear > 1 && sr < gearMax[this.currentGear - 2] * 0.78) {
      this.currentGear -= 1;
      this.shiftCutTimer = 0.05;
    }
    if (this.shiftCutTimer > 0) this.shiftCutTimer = Math.max(0, this.shiftCutTimer - 0.016);

    const low = this.currentGear === 1 ? 0 : gearMax[this.currentGear - 2] * 0.72;
    const high = gearMax[this.currentGear - 1];
    const rawRpm = Math.max(0.18, Math.min(1.0, 0.2 + ((sr - low) / Math.max(0.08, high - low)) * 0.8));
    this.smoothRpm += (rawRpm - this.smoothRpm) * (prevGear !== this.currentGear ? 0.58 : 0.22);

    // Audible, thrilling per-class engine acoustics (loud enough to feel alive!)
    let idleHz = 44;
    let maxHz = 118;
    let ratio2 = 1.5;
    let filtMin = 240;
    let filtSpan = 520;
    let vol = 0.085;

    if (isF1) {
      idleHz = 78; maxHz = 235; ratio2 = 1.5; filtMin = 420; filtSpan = 1050; vol = 0.115;
    } else if (isSuper) {
      // Exotic V10/V12 supercar roar (Lamborghini, Koenigsegg, McLaren)
      idleHz = 56; maxHz = 168; ratio2 = 1.25; filtMin = 320; filtSpan = 920; vol = 0.125;
    } else if (isHeavyTruck) {
      // Deep turbo-diesel rumble
      idleHz = 26; maxHz = 62; ratio2 = 1.33; filtMin = 140; filtSpan = 240; vol = 0.118;
    } else if (isTruck) {
      // Throaty V8 4x4 / Monster Truck growl
      idleHz = 34; maxHz = 88; ratio2 = 1.33; filtMin = 190; filtSpan = 380; vol = 0.12;
    } else if (isKart) {
      idleHz = 54; maxHz = 132; ratio2 = 1.5; filtMin = 280; filtSpan = 420; vol = 0.08;
    }

    const baseFreq = idleHz + this.smoothRpm * (maxHz - idleHz);
    const shiftDip = this.shiftCutTimer > 0 ? 0.45 : 1.0;
    const topSoften = sr > 0.85 ? 1 - (sr - 0.85) * 0.25 : 1;

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, t, 0.045);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * ratio2, t, 0.045);
    this.engineSub.frequency.setTargetAtTime(Math.max(22, baseFreq * 0.5), t, 0.045);
    this.engineFilter.frequency.setTargetAtTime(filtMin + this.smoothRpm * filtSpan, t, 0.055);
    this.engineGain.gain.setTargetAtTime((vol + this.smoothRpm * 0.068) * shiftDip * topSoften, t, 0.055);

    const screechLevel = drifting && sr > 0.14 ? Math.min(0.055, sr * 0.065) : 0;
    this.screechGain.gain.setTargetAtTime(screechLevel, t, 0.05);
  }

  updateFootstep(moving, dt, sprinting = false) {
    if (!moving || this.muted || !this.started || !this.ctx) {
      this.stepTimer = 0.14;
      return;
    }
    this.stepTimer -= dt;
    if (this.stepTimer <= 0) {
      this.stepTimer = sprinting ? 0.23 : 0.34;
      this._tone(120 + Math.random() * 25, 0.045, 'triangle', 0.024, 72);
    }
  }

  _noiseHit(dur, lpFreq, gainPeak) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const len = Math.max(64, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = lpFreq;
      filt.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.002, gainPeak), t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      src.connect(filt);
      filt.connect(g);
      g.connect(ctx.destination);
      src.start(t);
    } catch (_) {}
  }

  playShot(kind = 'pistol') {
    if (this.muted || !this.started || !this.ctx) return;
    if (kind === 'baton') {
      this._tone(190, 0.09, 'triangle', 0.06, 75);
      return;
    }
    if (kind === 'deagle') {
      this._tone(155, 0.22, 'sawtooth', 0.16, 40);
      this._noiseHit(0.24, 1400, 0.18);
      return;
    }
    if (kind === 'm4') {
      this._tone(270, 0.09, 'sawtooth', 0.11, 70);
      this._noiseHit(0.095, 2200, 0.12);
      return;
    }
    if (kind === 'rpg7' || kind === 'homing') {
      this._tone(130, 0.42, 'sawtooth', 0.12, 48);
      this._noiseHit(0.45, kind === 'homing' ? 1200 : 750, 0.14);
      return;
    }
    const pitch = kind === 'smg' ? 320 : 240;
    this._tone(pitch, 0.09, 'sawtooth', 0.085, 58);
    this._noiseHit(kind === 'smg' ? 0.08 : 0.12, kind === 'smg' ? 2400 : 1800, 0.095);
  }

  playExplosion() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(88, 0.65, 'sawtooth', 0.22, 22);
    this._tone(140, 0.45, 'triangle', 0.16, 30);
    this._noiseHit(0.75, 420, 0.24);
  }

  playLockTone() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(1180, 0.06, 'sine', 0.055, 1180);
  }

  playLogCrash() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(95, 0.25, 'triangle', 0.12, 42);
    this._noiseHit(0.32, 620, 0.12);
  }

  playGavel() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(140, 0.14, 'triangle', 0.08, 60);
    setTimeout(() => this._tone(130, 0.16, 'triangle', 0.075, 55), 180);
  }

  playJump() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(180, 0.09, 'sine', 0.04, 310);
  }

  playHorn() {
    if (this.muted || !this.started || !this.ctx) return;
    this._tone(311.1, 0.22, 'triangle', 0.036, 309);
    this._tone(392.0, 0.22, 'triangle', 0.028, 390);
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
    this._tone(95 + (1 - s) * 25, 0.22 * s + 0.08, 'sawtooth', 0.085 * s, 32);
    this._tone(165, 0.14, 'triangle', 0.055 * s, 54);
    this._noiseHit(0.18 + s * 0.16, 920 + s * 600, 0.085 * s);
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
    const sr = Math.max(0, Math.min(1, speedRatio));
    const base = 32 + sr * 40;
    this.engineOsc1.frequency.setTargetAtTime(base, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(base * 1.5, t, 0.08);
    this.engineSub.frequency.setTargetAtTime(Math.max(18, base * 0.5), t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(140 + sr * 180, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.028 + sr * 0.024, t, 0.1);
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
    const sr = Math.max(0, Math.min(1, speedRatio));
    const base = isJet ? (58 + sr * 68) : (42 + sr * 46);
    this.engineOsc1.frequency.setTargetAtTime(base, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(base * 1.5, t, 0.08);
    this.engineSub.frequency.setTargetAtTime(Math.max(22, base * 0.5), t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(isJet ? (240 + sr * 340) : (180 + sr * 220), t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.03 + sr * 0.024, t, 0.1);
    this.screechGain.gain.setTargetAtTime(0, t, 0.06);
  }

  speakPedestrian(line, pitch = 1.0) {
    if (this.muted || !line || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      const synth = window.speechSynthesis;
      if (synth.speaking) return;
      const u = new SpeechSynthesisUtterance(line);
      const preferFemale = pitch >= 1.04;
      const best = this._pickNaturalVoice(preferFemale);
      if (best) u.voice = best;
      u.lang = best?.lang || 'en-US';
      u.rate = 0.95 + Math.random() * 0.07;
      u.pitch = Math.max(0.92, Math.min(1.08, 0.96 + (pitch - 1.0) * 0.35));
      u.volume = 0.5;
      synth.speak(u);
    } catch (_) {}
  }

  _tone(freq, dur, type, vol, endFreq) {
    const ctx = this.ctx;
    if (!ctx) return;
    const safeVol = Math.max(0.002, vol);
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    gain.gain.setValueAtTime(safeVol, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}

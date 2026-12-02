// Procedural Web Audio Horror Engine with Convolution Reverb, Formant Filtering & Analog Saturation

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.reverb = null;
    this.reverbReturn = null;
    this.distortion = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.initialized = false;

    this.fanGain = null;
    this.buzzGain = null;
    this.droneGain = null;
    this.lightBuzzGain = null;
    this.breathGain = null;
    this.heartbeatTimer = 0;
    this.phoneCadenceTimer = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -12;
    this.compressor.knee.value = 16;
    this.compressor.ratio.value = 8;
    this.compressor.attack.value = 0.002;
    this.compressor.release.value = 0.18;

    this.master = ctx.createGain();
    this.master.gain.value = 0.82;
    this.compressor.connect(this.master);
    this.master.connect(ctx.destination);

    // 1. Pink/White Noise Buffer (3s)
    const len = ctx.sampleRate * 3;
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      data[i] = (b0 + b1 + b2 + b3 + w * 0.5362) * 0.14;
    }

    // 2. Dark Tiled Pizzeria Hall Convolution Reverb (2.2s IR)
    const irLen = Math.floor(ctx.sampleRate * 2.2);
    const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const chData = irBuf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < irLen; i++) {
        const t = i / irLen;
        const env = Math.pow(1 - t, 2.7);
        const raw = (Math.random() * 2 - 1) * env;
        lp = lp * 0.65 + raw * 0.35; // Dark hall air damping
        chData[i] = lp * (i < 400 ? 0.25 : 1.0);
      }
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = irBuf;
    this.reverbReturn = ctx.createGain();
    this.reverbReturn.gain.value = 0.55;
    this.reverb.connect(this.reverbReturn);
    this.reverbReturn.connect(this.compressor);

    // 3. WaveShaper Analog Saturation Curve
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i * 2) / 1024 - 1;
      curve[i] = Math.tanh(x * 7.5);
    }
    this.distortionCurve = curve;

    this._setupAmbientLoops();
    this.initialized = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.82, this.ctx.currentTime, 0.04);
    }
  }

  _setupAmbientLoops() {
    const ctx = this.ctx;

    // Office desk fan (motor + blade air chop)
    const fanNoise = ctx.createBufferSource();
    fanNoise.buffer = this.noiseBuffer;
    fanNoise.loop = true;
    const fanFilter = ctx.createBiquadFilter();
    fanFilter.type = 'bandpass';
    fanFilter.frequency.value = 175;
    fanFilter.Q.value = 1.4;
    const fanMotor = ctx.createOscillator();
    fanMotor.type = 'triangle';
    fanMotor.frequency.value = 54;
    const motorGain = ctx.createGain();
    motorGain.gain.value = 0.16;
    this.fanGain = ctx.createGain();
    this.fanGain.gain.value = 0;
    fanNoise.connect(fanFilter);
    fanFilter.connect(this.fanGain);
    fanMotor.connect(motorGain);
    motorGain.connect(this.fanGain);
    this.fanGain.connect(this.compressor);
    fanNoise.start();
    fanMotor.start();

    // 60Hz fluorescent hum + harmonic buzz
    const buzzOsc = ctx.createOscillator();
    buzzOsc.type = 'sawtooth';
    buzzOsc.frequency.value = 60;
    const buzzOsc2 = ctx.createOscillator();
    buzzOsc2.type = 'sawtooth';
    buzzOsc2.frequency.value = 120.4;
    const buzzFilter = ctx.createBiquadFilter();
    buzzFilter.type = 'lowpass';
    buzzFilter.frequency.value = 260;
    this.buzzGain = ctx.createGain();
    this.buzzGain.gain.value = 0;
    buzzOsc.connect(buzzFilter);
    buzzOsc2.connect(buzzFilter);
    buzzFilter.connect(this.buzzGain);
    this.buzzGain.connect(this.compressor);
    buzzOsc.start();
    buzzOsc2.start();

    // Deep atmospheric horror sub-drone
    const d1 = ctx.createOscillator();
    const d2 = ctx.createOscillator();
    const d3 = ctx.createOscillator();
    d1.type = 'sine'; d1.frequency.value = 36.7;
    d2.type = 'triangle'; d2.frequency.value = 38.1;
    d3.type = 'sawtooth'; d3.frequency.value = 73.4;
    const dFilt = ctx.createBiquadFilter();
    dFilt.type = 'lowpass';
    dFilt.frequency.value = 105;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0;
    d1.connect(dFilt); d2.connect(dFilt); d3.connect(dFilt);
    dFilt.connect(this.droneGain);
    this.droneGain.connect(this.compressor);
    this.droneGain.connect(this.reverb);
    d1.start(); d2.start(); d3.start();

    // Hall light buzz
    const lOsc = ctx.createOscillator();
    lOsc.type = 'sawtooth';
    lOsc.frequency.value = 120;
    const lFilt = ctx.createBiquadFilter();
    lFilt.type = 'bandpass';
    lFilt.frequency.value = 360;
    this.lightBuzzGain = ctx.createGain();
    this.lightBuzzGain.gain.value = 0;
    lOsc.connect(lFilt);
    lFilt.connect(this.lightBuzzGain);
    this.lightBuzzGain.connect(this.compressor);
    lOsc.start();
  }

  updateAmbience({ inGame, powerOut, distToOffice, hallLightOn, inCameras, tension, dt = 0.016 }) {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;

    if (!inGame) {
      this.fanGain.gain.setTargetAtTime(0, t, 0.1);
      this.buzzGain.gain.setTargetAtTime(0, t, 0.1);
      this.droneGain.gain.setTargetAtTime(0.08, t, 0.25);
      this.lightBuzzGain.gain.setTargetAtTime(0, t, 0.05);
      return;
    }

    if (powerOut) {
      this.fanGain.gain.setTargetAtTime(0, t, 0.04);
      this.buzzGain.gain.setTargetAtTime(0, t, 0.04);
      this.lightBuzzGain.gain.setTargetAtTime(0, t, 0.04);
      this.droneGain.gain.setTargetAtTime(0.03, t, 0.2);
      return;
    }

    const fanAtten = Math.max(0.015, 1 - distToOffice / 13);
    this.fanGain.gain.setTargetAtTime(0.15 * fanAtten, t, 0.12);
    this.buzzGain.gain.setTargetAtTime(0.025 * (inCameras ? 1.5 : 1.0), t, 0.1);
    this.droneGain.gain.setTargetAtTime(0.07 + tension * 0.16, t, 0.2);
    this.lightBuzzGain.gain.setTargetAtTime(hallLightOn ? 0.07 : 0, t, 0.03);

    // Dynamic Heartbeat when tension is elevated!
    if (tension > 0.28) {
      const interval = Math.max(0.42, 1.05 - tension * 0.62);
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = interval;
        this._playHeartbeat(0.15 + tension * 0.42);
      }
    }
  }

  _playHeartbeat(vol) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    [0, 0.15].forEach((offset, idx) => {
      const t = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 64 : 52, t);
      osc.frequency.exponentialRampToValueAtTime(26, t + 0.11);
      g.gain.setValueAtTime(vol * (idx === 0 ? 1.0 : 0.72), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g); g.connect(this.compressor);
      osc.start(t); osc.stop(t + 0.15);
    });
  }

  _spatialPan(sourcePos, playerPos, playerYaw) {
    if (!sourcePos || !playerPos) return { pan: 0, gain: 0.7 };
    const dx = sourcePos.x - playerPos.x;
    const dz = sourcePos.z - playerPos.z;
    const dist = Math.hypot(dx, dz);
    const gain = Math.max(0, Math.min(1, 1 - dist / 24));
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);
    const dotRight = dist > 0.01 ? (dx * rightX + dz * rightZ) / dist : 0;
    return { pan: Math.max(-0.96, Math.min(0.96, dotRight)), gain: Math.pow(gain, 1.55) };
  }

  playDoorSlam(closed = true) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // 1. Sub concrete impact
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(closed ? 115 : 88, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + 0.28);
    sg.gain.setValueAtTime(0.9, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    sub.connect(sg); sg.connect(this.compressor); sg.connect(this.reverb);
    sub.start(t); sub.stop(t + 0.34);

    // 2. Iron plate ring (inharmonic metallic clang)
    [182, 297, 465].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.85, t + 0.25);
      g.gain.setValueAtTime(0.22 / (i + 1), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g); g.connect(this.compressor); g.connect(this.reverb);
      osc.start(t); osc.stop(t + 0.3);
    });

    // 3. Pneumatic air burst
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(closed ? 1400 : 950, t);
    f.frequency.exponentialRampToValueAtTime(320, t + 0.24);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.45, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    n.connect(f); f.connect(ng); ng.connect(this.compressor); ng.connect(this.reverb);
    n.start(t); n.stop(t + 0.27);
  }

  playButtonClick(error = false) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = error ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(error ? 135 : 880, t);
    osc.frequency.exponentialRampToValueAtTime(error ? 75 : 260, t + 0.045);
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g); g.connect(this.compressor);
    osc.start(t); osc.stop(t + 0.06);
  }

  playFlashlightClick() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Crisp tactile mechanical switch click
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2600;
    f.Q.value = 3.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
    n.connect(f); f.connect(g); g.connect(this.compressor);
    n.start(t); n.stop(t + 0.03);
  }

  playTabletToggle(opening) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(opening ? 190 : 520, t);
    osc.frequency.exponentialRampToValueAtTime(opening ? 580 : 170, t + 0.13);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(g); g.connect(this.compressor);
    osc.start(t); osc.stop(t + 0.16);
    this.playStaticBurst(0.12, 0.22);
  }

  playStaticBurst(duration = 0.16, volume = 0.26) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1850;
    f.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    n.connect(f); f.connect(g); g.connect(this.compressor);
    n.start(t); n.stop(t + duration + 0.02);
  }

  playNoseHonk() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(530, t);
    osc.frequency.linearRampToValueAtTime(675, t + 0.055);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.18);
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g); g.connect(this.compressor); g.connect(this.reverb);
    osc.start(t); osc.stop(t + 0.24);
  }

  playWindowSting() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Classic FNAF 1 terrifying brass/string dissonance sting with reverb tail
    const freqs = [98.0, 103.8, 207.65, 293.66, 415.3];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, t);
      filter.frequency.exponentialRampToValueAtTime(240, t + 1.1);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
      osc.connect(filter); filter.connect(g);
      g.connect(this.compressor);
      g.connect(this.reverb);
      osc.start(t); osc.stop(t + 1.3);
    });
  }

  playFootstep(sourcePos, playerPos, playerYaw, heavy = true) {
    if (!this.initialized) return;
    const { pan, gain } = this._spatialPan(sourcePos, playerPos, playerYaw);
    if (gain < 0.015) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.compressor);
    panner.connect(this.reverb);

    // 1. Sub floor thump
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime((heavy ? 68 : 96) + Math.random() * 14, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + 0.14);
    sg.gain.setValueAtTime(0.65 * gain, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    sub.connect(sg); sg.connect(panner);
    sub.start(t); sub.stop(t + 0.18);

    // 2. Ceramic tile heel clack
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 1450 + Math.random() * 350;
    nf.Q.value = 1.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32 * gain, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    n.connect(nf); nf.connect(ng); ng.connect(panner);
    n.start(t); n.stop(t + 0.065);

    // 3. Servo piston clank
    if (heavy) {
      const srv = ctx.createOscillator();
      const srvG = ctx.createGain();
      srv.type = 'triangle';
      srv.frequency.setValueAtTime(420 + Math.random() * 90, t);
      srv.frequency.exponentialRampToValueAtTime(190, t + 0.07);
      srvG.gain.setValueAtTime(0.09 * gain, t);
      srvG.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      srv.connect(srvG); srvG.connect(panner);
      srv.start(t); srv.stop(t + 0.09);
    }
  }

  playFreddyLaugh(sourcePos, playerPos, playerYaw) {
    if (!this.initialized) return;
    const { pan, gain } = this._spatialPan(sourcePos, playerPos, playerYaw);
    const vol = Math.max(0.18, gain * 0.72);
    const ctx = this.ctx;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.compressor);
    panner.connect(this.reverb);

    // Deep creepy slowed vocal-formant laugh ("HO... HO... HO... HOO...")
    const delays = [0, 0.26, 0.54, 0.85];
    delays.forEach((d, idx) => {
      const t = ctx.currentTime + d;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const base = 92 - idx * 6;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.76, t + 0.21);

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass'; f1.frequency.value = 340; f1.Q.value = 4.2;
      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass'; f2.frequency.value = 760; f2.Q.value = 4.5;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

      osc.connect(f1); osc.connect(f2);
      f1.connect(g); f2.connect(g);
      g.connect(panner);
      osc.start(t); osc.stop(t + 0.25);
    });
  }

  playKitchenClatter(sourcePos, playerPos, playerYaw) {
    if (!this.initialized) return;
    const { pan, gain } = this._spatialPan(sourcePos, playerPos, playerYaw);
    const vol = Math.max(0.12, gain * 0.65);
    const ctx = this.ctx;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.compressor);
    panner.connect(this.reverb);

    for (let i = 0; i < 4; i++) {
      const t = ctx.currentTime + i * (0.07 + Math.random() * 0.11);
      // Inharmonic pot clang partials
      const base = 520 + Math.random() * 680;
      [base, base * 1.43, base * 2.18].forEach((freq, j) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime((vol * 0.35) / (j + 1), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        osc.connect(g); g.connect(panner);
        osc.start(t); osc.stop(t + 0.34);
      });
    }
  }

  playFoxyKnock() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const panner = ctx.createStereoPanner();
    panner.pan.value = -0.7;
    panner.connect(this.compressor);
    panner.connect(this.reverb);
    [0, 0.17, 0.34, 0.52].forEach((d) => {
      const t = ctx.currentTime + d;
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(118, t);
      sub.frequency.exponentialRampToValueAtTime(28, t + 0.16);
      sg.gain.setValueAtTime(0.95, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      sub.connect(sg); sg.connect(panner);
      sub.start(t); sub.stop(t + 0.2);

      const clang = ctx.createOscillator();
      const cg = ctx.createGain();
      clang.type = 'square';
      clang.frequency.setValueAtTime(240, t);
      clang.frequency.exponentialRampToValueAtTime(120, t + 0.12);
      cg.gain.setValueAtTime(0.22, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      clang.connect(cg); cg.connect(panner);
      clang.start(t); clang.stop(t + 0.15);
    });
  }

  playFoxyHum(sourcePos, playerPos, playerYaw) {
    if (!this.initialized) return;
    const { pan, gain } = this._spatialPan(sourcePos, playerPos, playerYaw);
    if (gain < 0.03) return;
    const ctx = this.ctx;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.compressor);
    panner.connect(this.reverb);
    const notes = [293.66, 329.63, 293.66, 261.63, 293.66];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.34;
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass'; filt.frequency.value = 640; filt.Q.value = 3.5;
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = f * 0.5;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22 * gain, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.31);
      osc.connect(filt); filt.connect(g); g.connect(panner);
      osc.start(t); osc.stop(t + 0.33);
    });
  }

  playSpotAlert() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modG = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.distortionCurve;
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.28);
    mod.frequency.value = 38;
    modG.gain.value = 140;
    mod.connect(modG); modG.connect(osc.frequency);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(shaper);
    shaper.connect(g);
    g.connect(this.compressor);
    g.connect(this.reverb);
    osc.start(t); mod.start(t);
    osc.stop(t + 0.5); mod.stop(t + 0.5);
  }

  playDistantCreak(pan = 0) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(260 + Math.random() * 140, t);
    filt.Q.value = 5.0;
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(88 + Math.random() * 35, t);
    osc.frequency.linearRampToValueAtTime(62, t + 0.75);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    osc.connect(filt); filt.connect(g); g.connect(panner);
    panner.connect(this.reverb);
    osc.start(t); osc.stop(t + 0.9);
  }

  playPowerOut() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 1.35);
    g.gain.setValueAtTime(0.42, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    osc.connect(g); g.connect(this.compressor); g.connect(this.reverb);
    osc.start(t); osc.stop(t + 1.45);
  }

  playGeneratorRestore() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(45, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.85);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
    osc.connect(g); g.connect(this.compressor); g.connect(this.reverb);
    osc.start(t); osc.stop(t + 1.0);
  }

  playToreadorNote(freq, dur = 0.28) {
    if (!this.initialized || !freq) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.value = freq;
    osc2.frequency.value = freq * 2.004;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.3, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); osc2.connect(g);
    g.connect(this.compressor); g.connect(this.reverb);
    osc.start(t); osc2.start(t);
    osc.stop(t + dur + 0.02); osc2.stop(t + dur + 0.02);
  }

  // STUDIO-GRADE MULTI-LAYERED FORMANT JUMPSCARE SHRIEK
  playJumpscare(golden = false, agentId = 'freddy') {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const dur = golden ? 1.5 : 1.45;

    // 1. Massive Sub Impact
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, t);
    sub.frequency.exponentialRampToValueAtTime(22, t + 0.85);
    subG.gain.setValueAtTime(1.0, t);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    sub.connect(subG); subG.connect(this.compressor);
    sub.start(t); sub.stop(t + 1.05);

    // 2. Scream Bus routed through Formant Bank -> WaveShaper Distortion -> Compressor + Reverb
    const screamMix = ctx.createGain();
    const formant1 = ctx.createBiquadFilter();
    formant1.type = 'bandpass'; formant1.frequency.value = golden ? 520 : 880; formant1.Q.value = 2.6;
    const formant2 = ctx.createBiquadFilter();
    formant2.type = 'bandpass'; formant2.frequency.value = golden ? 1050 : 1850; formant2.Q.value = 3.2;
    const formant3 = ctx.createBiquadFilter();
    formant3.type = 'bandpass'; formant3.frequency.value = 2900; formant3.Q.value = 2.8;

    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(512);
    for (let i = 0; i < 512; i++) {
      const x = (i * 2) / 512 - 1;
      curve[i] = Math.tanh(x * 14);
    }
    shaper.curve = curve;

    const outG = ctx.createGain();
    outG.gain.setValueAtTime(0.72, t);
    outG.gain.setValueAtTime(0.68, t + dur * 0.65);
    outG.gain.exponentialRampToValueAtTime(0.001, t + dur);

    screamMix.connect(formant1);
    screamMix.connect(formant2);
    screamMix.connect(formant3);
    formant1.connect(shaper);
    formant2.connect(shaper);
    formant3.connect(shaper);
    shaper.connect(outG);
    outG.connect(this.compressor);
    outG.connect(this.reverb);

    // Multiple FM scream oscillators
    const baseFreqs = golden
      ? [165, 220, 311]
      : agentId === 'foxy'
      ? [440, 620, 890]
      : agentId === 'chica'
      ? [390, 560, 790]
      : [310, 465, 690];

    baseFreqs.forEach((f, idx) => {
      const car = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modG = ctx.createGain();
      car.type = 'sawtooth';
      car.frequency.setValueAtTime(f, t);
      car.frequency.linearRampToValueAtTime(f * 1.28, t + 0.16);
      car.frequency.linearRampToValueAtTime(f * 0.84, t + dur);

      mod.type = idx % 2 === 0 ? 'square' : 'sawtooth';
      mod.frequency.setValueAtTime(42 + idx * 19, t);
      modG.gain.setValueAtTime(220 + idx * 90, t);

      mod.connect(modG);
      modG.connect(car.frequency);
      car.connect(screamMix);
      car.start(t); mod.start(t);
      car.stop(t + dur + 0.02); mod.stop(t + dur + 0.02);
    });

    // 3. Harsh Roaring Noise Burst
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 1750;
    nf.Q.value = 0.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.75, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(nf); nf.connect(ng); ng.connect(this.compressor);
    n.start(t); n.stop(t + dur + 0.02);

    // Foxy steel hook slash sound
    if (agentId === 'foxy') {
      const slash = ctx.createOscillator();
      const slG = ctx.createGain();
      slash.type = 'triangle';
      slash.frequency.setValueAtTime(2800, t + 0.08);
      slash.frequency.exponentialRampToValueAtTime(920, t + 0.28);
      slG.gain.setValueAtTime(0.45, t + 0.08);
      slG.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      slash.connect(slG); slG.connect(this.compressor);
      slash.start(t + 0.08); slash.stop(t + 0.34);
    }
  }

  playPhoneRing() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc1.frequency.value = 440;
    osc2.frequency.value = 480;
    g.gain.setValueAtTime(0.16, t);
    g.gain.setValueAtTime(0.0, t + 0.42);
    g.gain.setValueAtTime(0.16, t + 0.58);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    osc1.connect(g); osc2.connect(g); g.connect(this.compressor);
    osc1.start(t); osc2.start(t);
    osc1.stop(t + 1.05); osc2.stop(t + 1.05);
  }

  // Synthesized retro telephone voice syllables while Phone Guy speaks
  playPhoneSpeechBurst(durationSec = 2.0) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const steps = Math.floor(durationSec / 0.14);
    for (let i = 0; i < steps; i++) {
      if (Math.random() < 0.25) continue; // speech pause
      const t = ctx.currentTime + i * 0.14;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 115 + Math.random() * 55;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 700 + Math.random() * 900;
      bp.Q.value = 2.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(bp); bp.connect(g); g.connect(this.compressor);
      osc.start(t); osc.stop(t + 0.12);
    }
  }

  play6AMChimes() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const notes = [659.25, 523.25, 587.33, 392.0, 392.0, 587.33, 659.25, 523.25];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.42;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      osc.connect(g); g.connect(this.compressor); g.connect(this.reverb);
      osc.start(t); osc.stop(t + 0.64);
    });
  }

  playTapePickup() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const t = ctx.currentTime + i * 0.09;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g); g.connect(this.compressor); g.connect(this.reverb);
      osc.start(t); osc.stop(t + 0.28);
    });
  }
}

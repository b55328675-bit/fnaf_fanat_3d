// Sample-Driven Web Audio Horror Engine (CC0 Studio Foley + 3D Spatial Panning + Hall Convolution Reverb)

const AUDIO_FILES = {
  ambFan: './assets/audio/amb_fan.ogg',
  ambRoom: './assets/audio/amb_room.ogg',
  ambDrone: './assets/audio/amb_drone.ogg',
  doorClose: './assets/audio/door_close.ogg',
  doorOpen: './assets/audio/door_open.ogg',
  hydraulic: './assets/audio/hydraulic.ogg',
  switchOn: './assets/audio/switch_on.ogg',
  switchOff: './assets/audio/switch_off.ogg',
  btnClick: './assets/audio/btn_click.wav',
  btnError: './assets/audio/btn_error.ogg',
  camStatic: './assets/audio/cam_static.wav',
  stepHeavy1: './assets/audio/step_heavy_1.ogg',
  stepHeavy2: './assets/audio/step_heavy_2.ogg',
  stepMetal1: './assets/audio/step_metal_1.ogg',
  servo1: './assets/audio/servo_1.ogg',
  servo2: './assets/audio/servo_2.ogg',
  foxyKnock1: './assets/audio/foxy_knock_1.ogg',
  foxyKnock2: './assets/audio/foxy_knock_2.ogg',
  kitchen1: './assets/audio/kitchen_1.ogg',
  kitchen2: './assets/audio/kitchen_2.ogg',
  freddyLaugh: './assets/audio/freddy_laugh.ogg',
  creak1: './assets/audio/creak_1.ogg',
  creak2: './assets/audio/creak_2.ogg',
  whisper: './assets/audio/whisper.ogg',
  windowSting: './assets/audio/window_sting.ogg',
  spotAlert: './assets/audio/spot_alert.ogg',
  screamMonster: './assets/audio/scream_monster.ogg',
  screamOgre: './assets/audio/scream_ogre.ogg',
  screamGiant: './assets/audio/scream_giant.ogg',
  screamImpact: './assets/audio/scream_impact.ogg',
  leverPull: './assets/audio/lever_pull.ogg',
  tapeClick: './assets/audio/tape_click.ogg',
  pianoC4: './assets/audio/piano_c4.ogg',
  clockTick: './assets/audio/clock_tick.ogg',
  phoneRing: './assets/audio/phone_ring.wav',
  powerDown: './assets/audio/power_down.wav',
  powerUp: './assets/audio/power_up.wav',
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.reverb = null;
    this.reverbReturn = null;
    this.distortionCurve = null;
    this.noiseBuffer = null;
    this.buffers = {};
    this.loadingStarted = false;
    this.loopsStarted = false;
    this.muted = false;
    this.initialized = false;

    this.fanGain = null;
    this.roomGain = null;
    this.droneGain = null;
    this.lightBuzzGain = null;
    this.heartbeatTimer = 0;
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
    this.compressor.threshold.value = -11;
    this.compressor.knee.value = 14;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.002;
    this.compressor.release.value = 0.2;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.88;
    this.compressor.connect(this.master);
    this.master.connect(ctx.destination);

    // Pink-filtered natural noise buffer (for subtle air/static texture)
    const len = ctx.sampleRate * 2;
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

    // Dark tiled hallway impulse response (2.1s)
    const irLen = Math.floor(ctx.sampleRate * 2.1);
    const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const chData = irBuf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < irLen; i++) {
        const t = i / irLen;
        const env = Math.pow(1 - t, 2.8);
        const raw = (Math.random() * 2 - 1) * env;
        lp = lp * 0.68 + raw * 0.32;
        chData[i] = lp * (i < 350 ? 0.22 : 1.0);
      }
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = irBuf;
    this.reverbReturn = ctx.createGain();
    this.reverbReturn.gain.value = 0.48;
    this.reverb.connect(this.reverbReturn);
    this.reverbReturn.connect(this.compressor);

    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i * 2) / 1024 - 1;
      curve[i] = Math.tanh(x * 5.2);
    }
    this.distortionCurve = curve;

    this._setupAmbientLoops();
    this.initialized = true;
    this._preloadAllSamples();
  }

  async _preloadAllSamples() {
    if (this.loadingStarted || !this.ctx) return;
    this.loadingStarted = true;
    const entries = Object.entries(AUDIO_FILES);
    await Promise.all(entries.map(async ([key, url]) => {
      try {
        const res = await fetch(url);
        if (!res.ok) return;
        const arr = await res.arrayBuffer();
        const decoded = await this.ctx.decodeAudioData(arr);
        this.buffers[key] = decoded;
      } catch (_) {
        // Ignore single sample decode failures silently
      }
    }));
    this._startSampleLoops();
  }

  _startSampleLoops() {
    if (this.loopsStarted || !this.ctx) return;
    if (!this.buffers.ambFan && !this.buffers.ambRoom) return;
    this.loopsStarted = true;
    const ctx = this.ctx;

    if (this.buffers.ambFan) {
      const fanSrc = ctx.createBufferSource();
      fanSrc.buffer = this.buffers.ambFan;
      fanSrc.loop = true;
      const fanLp = ctx.createBiquadFilter();
      fanLp.type = 'lowpass';
      fanLp.frequency.value = 1600;
      fanSrc.connect(fanLp);
      fanLp.connect(this.fanGain);
      fanSrc.start();
    }

    if (this.buffers.ambRoom) {
      const roomSrc = ctx.createBufferSource();
      roomSrc.buffer = this.buffers.ambRoom;
      roomSrc.loop = true;
      const roomLp = ctx.createBiquadFilter();
      roomLp.type = 'lowpass';
      roomLp.frequency.value = 950;
      roomSrc.connect(roomLp);
      roomLp.connect(this.roomGain);
      roomSrc.start();
    }

    if (this.buffers.ambDrone) {
      const droneSrc = ctx.createBufferSource();
      droneSrc.buffer = this.buffers.ambDrone;
      droneSrc.loop = true;
      droneSrc.connect(this.droneGain);
      droneSrc.start();
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.88, this.ctx.currentTime, 0.04);
    }
  }

  _setupAmbientLoops() {
    const ctx = this.ctx;

    this.fanGain = ctx.createGain();
    this.fanGain.gain.value = 0;
    this.fanGain.connect(this.compressor);

    this.roomGain = ctx.createGain();
    this.roomGain.gain.value = 0;
    this.roomGain.connect(this.compressor);

    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0;
    this.droneGain.connect(this.compressor);

    // Subtle 120Hz fluorescent ballast hum (only when hall light is actively held)
    const lOsc = ctx.createOscillator();
    lOsc.type = 'sine';
    lOsc.frequency.value = 120;
    const lOsc2 = ctx.createOscillator();
    lOsc2.type = 'triangle';
    lOsc2.frequency.value = 240;
    const lFilt = ctx.createBiquadFilter();
    lFilt.type = 'lowpass';
    lFilt.frequency.value = 340;
    this.lightBuzzGain = ctx.createGain();
    this.lightBuzzGain.gain.value = 0;
    lOsc.connect(lFilt);
    lOsc2.connect(lFilt);
    lFilt.connect(this.lightBuzzGain);
    this.lightBuzzGain.connect(this.compressor);
    lOsc.start();
    lOsc2.start();
  }

  _playSample(key, {
    gain = 0.7,
    rate = 1.0,
    pan = 0,
    reverbSend = 0.25,
    delay = 0,
    duration = null,
    lowpass = null,
    highpass = null,
    bandpass = null,
    distort = false,
  } = {}) {
    if (!this.initialized || !this.ctx) return false;
    const buf = this.buffers[key];
    if (!buf) return false;

    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(rate, t);

    let head = src;

    if (highpass) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = highpass;
      head.connect(hp);
      head = hp;
    }
    if (lowpass) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = lowpass;
      head.connect(lp);
      head = lp;
    }
    if (bandpass) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = bandpass.freq;
      bp.Q.value = bandpass.Q ?? 1.2;
      head.connect(bp);
      head = bp;
    }
    if (distort) {
      const ws = ctx.createWaveShaper();
      ws.curve = this.distortionCurve;
      head.connect(ws);
      head = ws;
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    if (duration && duration < buf.duration / rate) {
      const fadeStart = t + Math.max(0.02, duration - 0.06);
      g.gain.setValueAtTime(gain, fadeStart);
      g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    }
    head.connect(g);

    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.96, Math.min(0.96, pan));
    g.connect(panner);
    panner.connect(this.compressor);

    if (reverbSend > 0) {
      const rg = ctx.createGain();
      rg.gain.value = reverbSend;
      panner.connect(rg);
      rg.connect(this.reverb);
    }

    src.start(t);
    if (duration) src.stop(t + duration + 0.02);
    return true;
  }

  updateAmbience({ inGame, powerOut, distToOffice, hallLightOn, inCameras, tension, dt = 0.016 }) {
    if (!this.initialized || !this.ctx) return;
    if (!this.loopsStarted) this._startSampleLoops();
    const t = this.ctx.currentTime;

    if (!inGame) {
      this.fanGain.gain.setTargetAtTime(0, t, 0.12);
      this.roomGain.gain.setTargetAtTime(0.18, t, 0.25);
      this.droneGain.gain.setTargetAtTime(0.14, t, 0.25);
      this.lightBuzzGain.gain.setTargetAtTime(0, t, 0.05);
      return;
    }

    if (powerOut) {
      this.fanGain.gain.setTargetAtTime(0, t, 0.04);
      this.roomGain.gain.setTargetAtTime(0.03, t, 0.1);
      this.lightBuzzGain.gain.setTargetAtTime(0, t, 0.04);
      this.droneGain.gain.setTargetAtTime(0.08, t, 0.2);
      return;
    }

    const fanAtten = Math.max(0.02, 1 - distToOffice / 13);
    this.fanGain.gain.setTargetAtTime(0.28 * fanAtten, t, 0.14);
    this.roomGain.gain.setTargetAtTime(inCameras ? 0.26 : 0.18, t, 0.15);
    this.droneGain.gain.setTargetAtTime(0.08 + tension * 0.28, t, 0.22);
    this.lightBuzzGain.gain.setTargetAtTime(hallLightOn ? 0.055 : 0, t, 0.03);

    if (tension > 0.30) {
      const interval = Math.max(0.42, 1.05 - tension * 0.62);
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = interval;
        this._playHeartbeat(0.16 + tension * 0.42);
      }
    }
  }

  _playHeartbeat(vol) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    [0, 0.16].forEach((offset, idx) => {
      const t = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 58 : 48, t);
      osc.frequency.exponentialRampToValueAtTime(25, t + 0.12);
      g.gain.setValueAtTime(vol * (idx === 0 ? 1.0 : 0.72), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  _spatialPan(sourcePos, playerPos, playerYaw) {
    if (!sourcePos || !playerPos) return { pan: 0, gain: 0.72 };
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
    const ok = this._playSample(closed ? 'doorClose' : 'doorOpen', {
      gain: 0.92,
      rate: closed ? 0.95 : 1.04,
      reverbSend: 0.45,
      lowpass: 3800,
    });
    this._playSample('hydraulic', {
      gain: 0.36,
      rate: closed ? 1.05 : 0.88,
      reverbSend: 0.25,
      duration: 0.48,
    });
    if (!ok) {
      const ctx = this.ctx, t = ctx.currentTime;
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(95, t);
      sub.frequency.exponentialRampToValueAtTime(24, t + 0.24);
      sg.gain.setValueAtTime(0.75, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      sub.connect(sg); sg.connect(this.compressor);
      sub.start(t); sub.stop(t + 0.3);
    }
  }

  playButtonClick(error = false) {
    if (!this.initialized) return;
    if (error) {
      this._playSample('btnError', { gain: 0.42, rate: 0.95, reverbSend: 0.1 });
    } else {
      this._playSample('btnClick', { gain: 0.55, rate: 0.96 + Math.random() * 0.08, reverbSend: 0.08 });
    }
  }

  playFlashlightClick() {
    if (!this.initialized) return;
    this._playSample('switchOn', { gain: 0.65, rate: 1.05 + Math.random() * 0.08, reverbSend: 0.06 });
  }

  playTabletToggle(opening) {
    if (!this.initialized) return;
    this._playSample(opening ? 'switchOn' : 'switchOff', {
      gain: 0.55,
      rate: opening ? 0.92 : 0.85,
      reverbSend: 0.12,
    });
    this.playStaticBurst(0.18, 0.28);
  }

  playStaticBurst(duration = 0.18, volume = 0.26) {
    if (!this.initialized) return;
    const ok = this._playSample('camStatic', {
      gain: volume * 1.15,
      rate: 0.95 + Math.random() * 0.12,
      duration,
      reverbSend: 0.05,
      bandpass: { freq: 2100, Q: 0.65 },
    });
    if (!ok) {
      const ctx = this.ctx, t = ctx.currentTime;
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const g = ctx.createGain();
      g.gain.setValueAtTime(volume, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + duration);
      n.connect(g); g.connect(this.compressor);
      n.start(t); n.stop(t + duration + 0.02);
    }
  }

  playNoseHonk() {
    if (!this.initialized) return;
    // Soft rubber squeaker toy honk (filtered formant + breath puff)
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(510, t);
    osc1.frequency.linearRampToValueAtTime(620, t + 0.04);
    osc1.frequency.exponentialRampToValueAtTime(430, t + 0.17);
    osc2.frequency.setValueAtTime(1020, t);
    osc2.frequency.exponentialRampToValueAtTime(860, t + 0.17);
    bp.type = 'bandpass';
    bp.frequency.value = 1150;
    bp.Q.value = 2.4;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.38, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
    osc1.connect(bp); osc2.connect(bp);
    bp.connect(g); g.connect(this.compressor); g.connect(this.reverb);
    osc1.start(t); osc2.start(t);
    osc1.stop(t + 0.22); osc2.stop(t + 0.22);
  }

  playWindowSting() {
    if (!this.initialized) return;
    this._playSample('windowSting', {
      gain: 0.92,
      rate: 0.96,
      reverbSend: 0.65,
    });
    this._playSample('spotAlert', {
      gain: 0.45,
      rate: 0.85,
      reverbSend: 0.55,
      duration: 1.4,
    });
  }

  playFootstep(sourcePos, playerPos, playerYaw, heavy = true) {
    if (!this.initialized) return;
    const { pan, gain } = this._spatialPan(sourcePos, playerPos, playerYaw);
    if (gain < 0.015) return;

    const stepKey = heavy
      ? (Math.random() < 0.5 ? 'stepHeavy1' : 'stepHeavy2')
      : (Math.random() < 0.5 ? 'stepMetal1' : 'stepHeavy1');

    this._playSample(stepKey, {
      gain: (heavy ? 0.82 : 0.58) * gain,
      rate: (heavy ? 0.78 : 0.96) + Math.random() * 0.14,
      pan,
      reverbSend: 0.48,
      lowpass: 2400,
    });

    if (heavy && Math.random() < 0.55) {
      this._playSample(Math.random() < 0.5 ? 'servo1' : 'servo2', {
        gain: 0.16 * gain,
        rate: 0.9 + Math.random() * 0.25,
        pan,
        reverbSend: 0.3,
        duration: 0.18,
        bandpass: { freq: 1100, Q: 1.4 },
      });
    }

    // Subtle physical floor sub-thud
    const ctx = this.ctx, t = ctx.currentTime;
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    sub.type = 'sine';
    sub.frequency.setValueAtTime(heavy ? 62 : 84, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + 0.12);
    sg.gain.setValueAtTime(0.45 * gain, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    sub.connect(sg); sg.connect(panner); panner.connect(this.compressor);
    sub.start(t); sub.stop(t + 0.16);
  }

  playFreddyLaugh(sourcePos, playerPos, playerYaw) {
    if (!this.initialized) return;
    const { pan, gain } = this._spatialPan(sourcePos, playerPos, playerYaw);
    const vol = Math.max(0.28, gain * 0.92);
    this._playSample('freddyLaugh', {
      gain: vol,
      rate: 0.72 + Math.random() * 0.06,
      pan,
      reverbSend: 0.75,
      lowpass: 2200,
    });
  }

  playKitchenClatter(sourcePos, playerPos, playerYaw) {
    if (!this.initialized) return;
    const { pan, gain } = this._spatialPan(sourcePos, playerPos, playerYaw);
    const vol = Math.max(0.22, gain * 0.85);
    for (let i = 0; i < 3; i++) {
      const key = i % 2 === 0 ? 'kitchen1' : 'kitchen2';
      this._playSample(key, {
        gain: vol * (0.85 - i * 0.15),
        rate: 0.85 + Math.random() * 0.38,
        pan,
        delay: i * (0.09 + Math.random() * 0.12),
        reverbSend: 0.65,
      });
    }
  }

  playFoxyKnock() {
    if (!this.initialized) return;
    [0, 0.18, 0.36, 0.56].forEach((delay, idx) => {
      const key = idx % 2 === 0 ? 'foxyKnock1' : 'foxyKnock2';
      this._playSample(key, {
        gain: 0.92,
        rate: 0.72 + idx * 0.04,
        pan: -0.72,
        delay,
        reverbSend: 0.55,
        lowpass: 2200,
      });
      const ctx = this.ctx, t = ctx.currentTime + delay;
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      const panner = ctx.createStereoPanner();
      panner.pan.value = -0.72;
      sub.type = 'sine';
      sub.frequency.setValueAtTime(105, t);
      sub.frequency.exponentialRampToValueAtTime(28, t + 0.14);
      sg.gain.setValueAtTime(0.7, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      sub.connect(sg); sg.connect(panner); panner.connect(this.compressor);
      sub.start(t); sub.stop(t + 0.18);
    });
  }

  playFoxyHum(sourcePos, playerPos, playerYaw) {
    if (!this.initialized) return;
    const { pan, gain } = this._spatialPan(sourcePos, playerPos, playerYaw);
    if (gain < 0.03) return;
    // Eerie echoed whisper/breathy motif from Pirate Cove
    this._playSample('whisper', {
      gain: Math.min(0.65, gain * 0.85),
      rate: 0.88,
      pan,
      reverbSend: 0.72,
      duration: 1.5,
    });
  }

  playSpotAlert() {
    if (!this.initialized) return;
    this._playSample('spotAlert', {
      gain: 0.72,
      rate: 1.08,
      reverbSend: 0.52,
      duration: 0.95,
    });
  }

  playDistantCreak(pan = 0) {
    if (!this.initialized) return;
    const key = Math.random() < 0.5 ? 'creak1' : 'creak2';
    this._playSample(key, {
      gain: 0.34,
      rate: 0.85 + Math.random() * 0.25,
      pan,
      reverbSend: 0.72,
    });
  }

  playPowerOut() {
    if (!this.initialized) return;
    this._playSample('powerDown', { gain: 0.85, rate: 0.95, reverbSend: 0.45 });
  }

  playGeneratorRestore() {
    if (!this.initialized) return;
    this._playSample('leverPull', { gain: 0.75, rate: 0.92, reverbSend: 0.35 });
    this._playSample('powerUp', { gain: 0.78, rate: 1.0, delay: 0.14, reverbSend: 0.4 });
  }

  playToreadorNote(freq, dur = 0.28) {
    if (!this.initialized || !freq) return;
    // Real piano sample pitch-shifted into an eerie dark music-box chime
    const rate = Math.max(0.45, Math.min(2.8, (freq * 2) / 261.63));
    this._playSample('pianoC4', {
      gain: 0.44,
      rate,
      reverbSend: 0.65,
      duration: Math.max(0.32, dur * 1.4),
      highpass: 380,
      lowpass: 4200,
    });
  }

  // STUDIO MULTI-LAYERED FOLEY & MONSTER ROAR JUMPSCARE
  playJumpscare(golden = false, agentId = 'freddy') {
    if (!this.initialized) return;

    const pitchByChar = golden
      ? 0.58
      : agentId === 'foxy'
      ? 1.18
      : agentId === 'chica'
      ? 1.08
      : agentId === 'bonnie'
      ? 0.96
      : 0.88;

    // 1. Massive cinematic horror impact
    this._playSample('screamImpact', {
      gain: 0.98,
      rate: golden ? 0.72 : 1.0,
      reverbSend: 0.45,
      distort: true,
    });

    // 2. Monster screech + primal death scream layered with analog saturation
    this._playSample('screamMonster', {
      gain: 0.95,
      rate: pitchByChar,
      reverbSend: 0.4,
      distort: true,
    });
    this._playSample(agentId === 'foxy' || agentId === 'chica' ? 'screamOgre' : 'screamGiant', {
      gain: 0.85,
      rate: pitchByChar * 1.06,
      delay: 0.03,
      reverbSend: 0.35,
      distort: true,
    });

    // 3. Harsh mechanical servo screech & CRT static burst
    this._playSample('servo1', {
      gain: 0.62,
      rate: 1.45,
      reverbSend: 0.25,
      distort: true,
    });
    this._playSample('camStatic', {
      gain: 0.42,
      rate: 1.1,
      duration: 1.25,
      reverbSend: 0.15,
    });

    // 4. Deep physical sub-bass chest punch
    const ctx = this.ctx, t = ctx.currentTime;
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + 0.8);
    subG.gain.setValueAtTime(0.95, t);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
    sub.connect(subG); subG.connect(this.compressor);
    sub.start(t); sub.stop(t + 1.0);
  }

  playPhoneRing() {
    if (!this.initialized) return;
    this._playSample('phoneRing', {
      gain: 0.55,
      rate: 1.0,
      reverbSend: 0.28,
      duration: 2.1,
      bandpass: { freq: 1450, Q: 0.8 },
    });
  }

  // Muffled realistic telephone speech murmur (no 8-bit beeps!)
  playPhoneSpeechBurst(durationSec = 2.6) {
    if (!this.initialized) return;
    // Play muffled radio/whispered voice texture through narrow telephone bandpass (400-2400 Hz)
    const ok = this._playSample('whisper', {
      gain: 0.36,
      rate: 1.15 + Math.random() * 0.25,
      duration: Math.min(2.4, durationSec),
      reverbSend: 0.12,
      bandpass: { freq: 1150, Q: 1.6 },
    });
    if (!ok) {
      this._playSample('camStatic', { gain: 0.08, duration: 0.6, bandpass: { freq: 1100, Q: 1.5 } });
    }
  }

  play6AMChimes() {
    if (!this.initialized) return;
    // Grandfather clock Westminster chimes using real acoustic piano/bell partials!
    const notes = [659.25, 523.25, 587.33, 392.0, 392.0, 587.33, 659.25, 523.25];
    notes.forEach((f, i) => {
      const rate = f / 261.63;
      this._playSample('pianoC4', {
        gain: 0.62,
        rate,
        delay: i * 0.46,
        reverbSend: 0.72,
        duration: 1.1,
      });
      // Deep grandfather clock bass strike on first and final chime
      if (i === 0 || i === notes.length - 1) {
        this._playSample('pianoC4', {
          gain: 0.45,
          rate: rate * 0.5,
          delay: i * 0.46,
          reverbSend: 0.75,
          duration: 1.6,
        });
      }
    });
  }

  playTapePickup() {
    if (!this.initialized) return;
    this._playSample('tapeClick', { gain: 0.72, rate: 1.08, reverbSend: 0.2 });
    this._playSample('servo2', { gain: 0.28, rate: 1.3, delay: 0.08, duration: 0.25, reverbSend: 0.15 });
  }
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.muted = false;

    this.fanGain = null;
    this.buzzGain = null;
    this.droneGain = null;
    this.lightBuzzGain = null;
    this.staticGain = null;
    this.initialized = false;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.2;

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.72;
    this.compressor.connect(this.master);
    this.master.connect(this.ctx.destination);

    // Pre-generate 2 seconds of white/pink noise
    const len = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 0.5;
    }

    this._setupAmbientLoops();
    this.initialized = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  _setupAmbientLoops() {
    const ctx = this.ctx;

    // 1. Office desk fan (filtered noise + low motor hum)
    const fanNoise = ctx.createBufferSource();
    fanNoise.buffer = this.noiseBuffer;
    fanNoise.loop = true;
    const fanFilter = ctx.createBiquadFilter();
    fanFilter.type = 'bandpass';
    fanFilter.frequency.value = 190;
    fanFilter.Q.value = 1.6;
    this.fanGain = ctx.createGain();
    this.fanGain.gain.value = 0.0;
    fanNoise.connect(fanFilter);
    fanFilter.connect(this.fanGain);
    this.fanGain.connect(this.compressor);
    fanNoise.start();

    // 2. Electrical 60Hz fluorescent hum
    const buzzOsc = ctx.createOscillator();
    buzzOsc.type = 'sawtooth';
    buzzOsc.frequency.value = 60;
    const buzzFilter = ctx.createBiquadFilter();
    buzzFilter.type = 'lowpass';
    buzzFilter.frequency.value = 240;
    this.buzzGain = ctx.createGain();
    this.buzzGain.gain.value = 0.0;
    buzzOsc.connect(buzzFilter);
    buzzFilter.connect(this.buzzGain);
    this.buzzGain.connect(this.compressor);
    buzzOsc.start();

    // 3. Pizzeria eerie sub-bass dread drone
    const droneOsc1 = ctx.createOscillator();
    const droneOsc2 = ctx.createOscillator();
    droneOsc1.type = 'sine';
    droneOsc2.type = 'triangle';
    droneOsc1.frequency.value = 41.2;
    droneOsc2.frequency.value = 43.0; // eerie slow beating
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 110;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.0;
    droneOsc1.connect(droneFilter);
    droneOsc2.connect(droneFilter);
    droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.compressor);
    droneOsc1.start();
    droneOsc2.start();

    // 4. Hall light active buzz
    const lOsc = ctx.createOscillator();
    lOsc.type = 'sawtooth';
    lOsc.frequency.value = 120;
    const lFilter = ctx.createBiquadFilter();
    lFilter.type = 'bandpass';
    lFilter.frequency.value = 340;
    this.lightBuzzGain = ctx.createGain();
    this.lightBuzzGain.gain.value = 0.0;
    lOsc.connect(lFilter);
    lFilter.connect(this.lightBuzzGain);
    this.lightBuzzGain.connect(this.compressor);
    lOsc.start();
  }

  updateAmbience({ inGame, powerOut, distToOffice, hallLightOn, inCameras, tension }) {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;

    if (!inGame) {
      this.fanGain.gain.setTargetAtTime(0, t, 0.1);
      this.buzzGain.gain.setTargetAtTime(0, t, 0.1);
      this.droneGain.gain.setTargetAtTime(0.06, t, 0.2);
      this.lightBuzzGain.gain.setTargetAtTime(0, t, 0.05);
      return;
    }

    if (powerOut) {
      this.fanGain.gain.setTargetAtTime(0, t, 0.05);
      this.buzzGain.gain.setTargetAtTime(0, t, 0.05);
      this.lightBuzzGain.gain.setTargetAtTime(0, t, 0.05);
      this.droneGain.gain.setTargetAtTime(0.02, t, 0.3);
      return;
    }

    // Fan gets quieter as you walk away from the office
    const fanAtten = Math.max(0.02, 1 - distToOffice / 14);
    this.fanGain.gain.setTargetAtTime(0.14 * fanAtten, t, 0.12);
    this.buzzGain.gain.setTargetAtTime(0.028 * (inCameras ? 1.4 : 1.0), t, 0.1);
    this.droneGain.gain.setTargetAtTime(0.07 + tension * 0.12, t, 0.25);
    this.lightBuzzGain.gain.setTargetAtTime(hallLightOn ? 0.065 : 0, t, 0.03);
  }

  _spatialPan(sourcePos, playerPos, playerYaw) {
    if (!sourcePos || !playerPos) return { pan: 0, gain: 0.7 };
    const dx = sourcePos.x - playerPos.x;
    const dz = sourcePos.z - playerPos.z;
    const dist = Math.hypot(dx, dz);
    const gain = Math.max(0, Math.min(1, 1 - dist / 22));
    // Right vector from playerYaw (camera looks along -sin(yaw), -cos(yaw))
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);
    const dotRight = dist > 0.01 ? (dx * rightX + dz * rightZ) / dist : 0;
    return { pan: Math.max(-0.95, Math.min(0.95, dotRight)), gain: gain * gain };
  }

  playDoorSlam(closed = true) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Sub impact thud
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(closed ? 140 : 105, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.24);
    g.gain.setValueAtTime(0.75, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(t);
    osc.stop(t + 0.3);

    // Metallic clank + pneumatic hiss
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = closed ? 720 : 520;
    f.Q.value = 2.2;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.45, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    n.connect(f); f.connect(ng); ng.connect(this.compressor);
    n.start(t); n.stop(t + 0.24);
  }

  playButtonClick(error = false) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = error ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(error ? 130 : 740, t);
    osc.frequency.exponentialRampToValueAtTime(error ? 90 : 320, t + 0.055);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g); g.connect(this.compressor);
    osc.start(t); osc.stop(t + 0.07);
  }

  playFlashlightClick() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.025);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    osc.connect(g); g.connect(this.compressor);
    osc.start(t); osc.stop(t + 0.035);
  }

  playTabletToggle(opening) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(opening ? 240 : 480, t);
    osc.frequency.exponentialRampToValueAtTime(opening ? 540 : 210, t + 0.14);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g); g.connect(this.compressor);
    osc.start(t); osc.stop(t + 0.17);
    this.playStaticBurst(0.11, 0.16);
  }

  playStaticBurst(duration = 0.15, volume = 0.25) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 900;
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
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.linearRampToValueAtTime(660, t + 0.06);
    osc.frequency.exponentialRampToValueAtTime(430, t + 0.19);
    g.gain.setValueAtTime(0.42, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g); g.connect(this.compressor);
    osc.start(t); osc.stop(t + 0.24);
  }

  playWindowSting() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const freqs = [110, 116.5, 220, 311.1]; // dissonant minor 2nd + tritone horror chord!
    for (const freq of freqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1900, t);
      filter.frequency.exponentialRampToValueAtTime(220, t + 0.85);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      osc.connect(filter); filter.connect(g); g.connect(this.compressor);
      osc.start(t); osc.stop(t + 0.95);
    }
  }

  playFootstep(sourcePos, playerPos, playerYaw, heavy = true) {
    if (!this.initialized) return;
    const { pan, gain } = this._spatialPan(sourcePos, playerPos, playerYaw);
    if (gain < 0.02) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.compressor);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 88 + Math.random() * 18 : 130, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.14);
    g.gain.setValueAtTime(0.45 * gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g); g.connect(panner);
    osc.start(t); osc.stop(t + 0.18);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 460 + Math.random() * 180;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.18 * gain, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    n.connect(f); f.connect(ng); ng.connect(panner);
    n.start(t); n.stop(t + 0.1);
  }

  playFreddyLaugh(sourcePos, playerPos, playerYaw) {
    if (!this.initialized) return;
    const { pan, gain } = this._spatialPan(sourcePos, playerPos, playerYaw);
    const vol = Math.max(0.14, gain * 0.6);
    const ctx = this.ctx;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.compressor);

    // Deep slowed 4-syllable robotic laugh
    const delays = [0, 0.24, 0.48, 0.75];
    delays.forEach((d, idx) => {
      const t = ctx.currentTime + d;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const base = 105 - idx * 8;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.72, t + 0.18);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 2.4;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
      osc.connect(filter); filter.connect(g); g.connect(panner);
      osc.start(t); osc.stop(t + 0.22);
    });
  }

  playKitchenClatter(sourcePos, playerPos, playerYaw) {
    if (!this.initialized) return;
    const { pan, gain } = this._spatialPan(sourcePos, playerPos, playerYaw);
    const vol = Math.max(0.1, gain * 0.5);
    const ctx = this.ctx;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.compressor);

    for (let i = 0; i < 3; i++) {
      const t = ctx.currentTime + i * (0.08 + Math.random() * 0.12);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(600 + Math.random() * 1100, t);
      osc.frequency.exponentialRampToValueAtTime(260, t + 0.18);
      g.gain.setValueAtTime(vol * 0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g); g.connect(panner);
      osc.start(t); osc.stop(t + 0.24);
    }
  }

  playFoxyKnock() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const panner = ctx.createStereoPanner();
    panner.pan.value = -0.65;
    panner.connect(this.compressor);
    [0, 0.19, 0.38, 0.56].forEach((d) => {
      const t = ctx.currentTime + d;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(125, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.16);
      g.gain.setValueAtTime(0.8, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g); g.connect(panner);
      osc.start(t); osc.stop(t + 0.2);
    });
  }

  playFoxyHum(sourcePos, playerPos, playerYaw) {
    if (!this.initialized) return;
    const { pan, gain } = this._spatialPan(sourcePos, playerPos, playerYaw);
    if (gain < 0.04) return;
    const ctx = this.ctx;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.compressor);
    const notes = [293.66, 329.63, 293.66, 261.63, 293.66];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.32;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14 * gain, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g); g.connect(panner);
      osc.start(t); osc.stop(t + 0.3);
    });
  }

  playSpotAlert() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(590, t + 0.22);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    osc.connect(g); g.connect(this.compressor);
    osc.start(t); osc.stop(t + 0.46);
  }

  playPowerOut() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 1.2);
    g.gain.setValueAtTime(0.38, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
    osc.connect(g); g.connect(this.compressor);
    osc.start(t); osc.stop(t + 1.3);
  }

  // Toreador March Music Box (for Freddy Power Outage sequence)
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
    osc2.frequency.value = freq * 2.003;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); osc2.connect(g); g.connect(this.compressor);
    osc.start(t); osc2.start(t);
    osc.stop(t + dur + 0.02); osc2.stop(t + dur + 0.02);
  }

  playJumpscare(golden = false) {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // 1. Sub-bass impact
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 0.8);
    subG.gain.setValueAtTime(0.9, t);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    sub.connect(subG); subG.connect(this.compressor);
    sub.start(t); sub.stop(t + 1.05);

    // 2. FM-modulated distorted shriek
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const screamGain = ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(golden ? 280 : 540, t);
    carrier.frequency.linearRampToValueAtTime(golden ? 190 : 790, t + 0.3);
    carrier.frequency.linearRampToValueAtTime(golden ? 140 : 410, t + 1.15);

    mod.type = 'square';
    mod.frequency.setValueAtTime(golden ? 24 : 58, t);
    modGain.gain.setValueAtTime(golden ? 260 : 380, t);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    screamGain.gain.setValueAtTime(0.65, t);
    screamGain.gain.exponentialRampToValueAtTime(0.001, t + 1.25);

    carrier.connect(screamGain);
    screamGain.connect(this.compressor);
    mod.start(t); carrier.start(t);
    mod.stop(t + 1.28); carrier.stop(t + 1.28);

    // 3. Harsh noise roar
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1350;
    f.Q.value = 0.8;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.55, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    n.connect(f); f.connect(ng); ng.connect(this.compressor);
    n.start(t); n.stop(t + 1.22);
  }

  playPhoneRing() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.value = 440;
    osc2.frequency.value = 480;
    g.gain.setValueAtTime(0.18, t);
    g.gain.setValueAtTime(0.0, t + 0.42);
    g.gain.setValueAtTime(0.18, t + 0.58);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    osc1.connect(g); osc2.connect(g); g.connect(this.compressor);
    osc1.start(t); osc2.start(t);
    osc1.stop(t + 1.05); osc2.stop(t + 1.05);
  }

  play6AMChimes() {
    if (!this.initialized) return;
    const ctx = this.ctx;
    // Classic 4-note grandfather clock chime + celebratory chord
    const notes = [659.25, 523.25, 587.33, 392.0, 392.0, 587.33, 659.25, 523.25];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.42;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.32, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g); g.connect(this.compressor);
      osc.start(t); osc.stop(t + 0.6);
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
      osc.connect(g); g.connect(this.compressor);
      osc.start(t); osc.stop(t + 0.28);
    });
  }
}

import * as THREE from 'three';
import {
  CAMERAS,
  ELEVATED_PLATFORMS,
  buildStaticColliders,
} from '../config/mapData.js';
import { createTextures } from './Textures.js';
import { AudioEngine } from './AudioEngine.js';
import { buildWorld } from './WorldBuilder.js';
import { AnimatronicManager, NIGHT_AI_LEVELS } from '../entities/AnimatronicAI.js';
import { TEXTS } from '../config/locale.js';

const HOUR_DURATION = 45; // 45s per in-game hour -> 270s (4m30s) per full night
const STORAGE_KEY = 'fnaf3d_save_v1';

// Toreador March notes (Hz)
const TOREADOR_NOTES = [
  [392.0, 0.35], [440.0, 0.2], [392.0, 0.35], [329.63, 0.35], [329.63, 0.35],
  [329.63, 0.3], [293.66, 0.2], [329.63, 0.2], [349.23, 0.45], [293.66, 0.45],
  [392.0, 0.35], [440.0, 0.2], [392.0, 0.35], [329.63, 0.35], [329.63, 0.35],
  [329.63, 0.3], [293.66, 0.2], [329.63, 0.2], [349.23, 0.5], [261.63, 0.5],
];

export class Game {
  constructor(ui) {
    this.ui = ui;
    this.lang = 'ru';
    this.audio = new AudioEngine();
    this.save = this._loadSave();

    // Three.js Setup
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020204);
    this.scene.fog = new THREE.FogExp2(0x020205, 0.088);

    // Ambient moon/emergency faint fill so pitch-black shapes remain faintly eerie
    this.ambientLight = new THREE.AmbientLight(0x161b2e, 0.42);
    this.scene.add(this.ambientLight);

    // Player Camera & Flashlight
    this.playerCam = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 45);
    this.cctvCam = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 45);
    this.cctvLight = new THREE.PointLight(0xaad6b8, 1.8, 14, 1.4);
    this.scene.add(this.cctvLight);

    this.flashlight = new THREE.SpotLight(0xfff1d6, 0, 18, Math.PI / 5.5, 0.55, 1.35);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(512, 512);
    this.scene.add(this.flashlight, this.flashlight.target);

    // Jumpscare harsh strobe spotlight
    this.jumpscareLight = new THREE.PointLight(0xffdddd, 0, 5, 1.0);
    this.scene.add(this.jumpscareLight);

    // Textures & World
    this.textures = createTextures();
    this.staticColliders = buildStaticColliders();
    const { interactables, animatedProps } = buildWorld(this.scene, this.textures);
    this.interactables = interactables;
    this.props = animatedProps;
    this.raycaster = new THREE.Raycaster();

    // Animatronics
    this.aiManager = new AnimatronicManager(this.scene, this.textures, this.audio, this.staticColliders);

    // Game State
    this.state = 'MENU'; // MENU | INTRO | PLAYING | PAUSED | POWER_OUT | JUMPSCARE | WIN | GAMEOVER
    this.night = 1;
    this.customAI = { freddy: 5, bonnie: 8, chica: 7, foxy: 6 };
    this.elapsedNight = 0;
    this.hour = 0;
    this.power = 100;
    this.flashBattery = 100;
    this.stamina = 100;

    this.doors = { left: false, right: false };
    this.hallLights = { left: false, right: false };
    this.flashlightOn = false;
    this.camerasOpen = false;
    this.activeCamId = '1A';
    this.camStaticTimer = 0;
    this.hallucinationTimer = 0;

    // Player Transform & Input
    this.playerPos = new THREE.Vector3(0, 0, 10.6);
    this.playerYaw = 0; // 0 looks North (-Z toward desk)
    this.playerPitch = 0;
    this.crouching = false;
    this.eyeHeight = 1.65;
    this.bobPhase = 0;
    this.keys = new Set();
    this.pointerLocked = false;
    this.isDraggingLook = false;
    this.lastMouse = { x: 0, y: 0 };

    // Special sequences
    this.goldenActive = false;
    this.goldenStareTimer = 0;
    this.cam2bChecks = 0;
    this.powerOutTimer = 0;
    this.powerOutStage = 0;
    this.toreadorIdx = 0;
    this.toreadorNoteTimer = 0;
    this.jumpscareAgent = null;
    this.jumpscareTimer = 0;
    this.jumpscareGolden = false;
    this.phoneTimers = [];
    this.subtitleTimer = 0;
    this.clockTime = 0;
    this.lastHovered = null;

    this._bindEvents();
    this._initStaticNoiseCanvas();
    this.ui.sync(this);
    this._loop(performance.now());
  }

  _loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { unlockedNight: 1, completed5: false, secrets: {}, tapes: [] };
  }

  _persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.save));
    } catch (_) {}
  }

  unlockSecret(id) {
    if (!this.save.secrets[id]) {
      this.save.secrets[id] = true;
      this._persistSave();
      const t = TEXTS[this.lang];
      const item = t.secretsList.find((s) => s.id === id);
      if (item) {
        this.ui.showToast(`★ ${item.title}`);
      }
      this.ui.renderSecrets(this);
    }
  }

  setLanguage(lang) {
    this.lang = lang;
    this.ui.sync(this);
  }

  startNight(nightNum, customLevels = null) {
    this.audio.init();

    // Check 1987 Easter egg!
    if (customLevels && customLevels.freddy === 1 && customLevels.bonnie === 9 && customLevels.chica === 8 && customLevels.foxy === 7) {
      this.unlockSecret('1987');
      this.state = 'PLAYING';
      this.triggerJumpscare(null, true);
      return;
    }

    this.night = nightNum;
    const levels = customLevels || NIGHT_AI_LEVELS[nightNum] || NIGHT_AI_LEVELS[5];
    this.aiManager.resetForNight(levels);

    // Reset player in Security Office looking at desk
    this.playerPos.set(0, 0, 10.6);
    this.playerYaw = 0;
    this.playerPitch = -0.04;
    this.playerCam.rotation.order = 'YXZ';
    this.playerCam.rotation.set(this.playerPitch, this.playerYaw, 0);
    this.crouching = false;
    this.eyeHeight = 1.65;

    this.elapsedNight = 0;
    this.hour = 0;
    this.power = 100;
    this.flashBattery = 100;
    this.stamina = 100;

    this.doors = { left: false, right: false };
    this.hallLights = { left: false, right: false };
    this.flashlightOn = false;
    this.camerasOpen = false;
    this.activeCamId = '1A';
    this.camStaticTimer = 0;
    this.hallucinationTimer = 0;

    this.goldenActive = false;
    this.goldenStareTimer = 0;
    this.cam2bChecks = 0;
    this.props.goldenFreddyRig.root.visible = false;
    this.props.cam2bPosterMesh.material.map = this.textures.celebratePoster;
    this.props.cam2bPosterMesh.material.needsUpdate = true;
    this.props.pirateSignMesh.material.map = this.textures.pirateSignNormal;
    this.props.pirateSignMesh.material.needsUpdate = true;

    this.props.tapes.forEach((tp) => {
      tp.collected = this.save.tapes.includes(tp.id);
      tp.group.visible = !tp.collected;
    });

    this.jumpscareLight.intensity = 0;
    this.props.officeLight.intensity = 1.9;
    this.props.officeBulb.material.emissiveIntensity = 0.9;

    this.state = 'INTRO';
    this.ui.showIntro(this.night, customLevels ? TEXTS[this.lang].customNight : `${TEXTS[this.lang].nightLabel} ${this.night}`);
    this.audio.playStaticBurst(0.25, 0.25);

    setTimeout(() => {
      if (this.state !== 'INTRO') return;
      this.state = 'PLAYING';
      this.ui.sync(this);
      this._startPhoneCall();
      this._requestPointerLock();
    }, 2400);
  }

  _startPhoneCall() {
    this._clearPhoneTimers();
    const lines = TEXTS[this.lang].phoneLines[Math.min(5, this.night)];
    if (!lines || lines.length === 0) return;

    this.audio.playPhoneRing();
    this.ui.setMuteCallVisible(true);
    let delay = 1400;
    lines.forEach((line, idx) => {
      const id = setTimeout(() => {
        if (this.state !== 'PLAYING') return;
        this.audio.playStaticBurst(0.08, 0.08);
        this.showSubtitle(line, 5.8);
        if (idx === lines.length - 1) {
          this.ui.setMuteCallVisible(false);
        }
      }, delay);
      this.phoneTimers.push(id);
      delay += 6000;
    });
  }

  mutePhoneCall() {
    this._clearPhoneTimers();
    this.ui.setMuteCallVisible(false);
    this.ui.hideSubtitle();
    this.audio.playButtonClick(false);
  }

  _clearPhoneTimers() {
    this.phoneTimers.forEach((id) => clearTimeout(id));
    this.phoneTimers = [];
  }

  showSubtitle(text, duration = 5) {
    this.subtitleTimer = duration;
    this.ui.showSubtitle(text);
  }

  togglePause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      if (document.pointerLockElement) document.exitPointerLock();
      this.ui.sync(this);
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.ui.sync(this);
      this._requestPointerLock();
    }
  }

  returnToMenu() {
    this._clearPhoneTimers();
    this.state = 'MENU';
    this.camerasOpen = false;
    this.playerCam.rotation.z = 0;
    this.props.goldenFreddyRig.root.visible = false;
    this.props.officeLight.intensity = 1.9;
    this.jumpscareLight.intensity = 0;
    if (document.pointerLockElement) document.exitPointerLock();
    // Put Freddy on stage for atmospheric menu shot
    this.aiManager.resetForNight({ freddy: 0, bonnie: 0, chica: 0, foxy: 0 });
    this.ui.sync(this);
  }

  toggleDoor(side) {
    if (this.state !== 'PLAYING' || this.power <= 0) return;
    this.doors[side] = !this.doors[side];
    this.audio.playDoorSlam(this.doors[side]);
    this.ui.sync(this);
  }

  toggleHallLight(side) {
    if (this.state !== 'PLAYING' || this.power <= 0) return;
    const prev = this.hallLights[side];
    this.hallLights.left = false;
    this.hallLights.right = false;
    this.hallLights[side] = !prev;
    this.audio.playButtonClick(false);
  }

  toggleFlashlight() {
    if (this.state !== 'PLAYING') return;
    if (this.flashBattery <= 0 && !this.flashlightOn) {
      this.audio.playButtonClick(true);
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    this.audio.playFlashlightClick();
  }

  toggleCameras() {
    if (this.state !== 'PLAYING' || this.power <= 0) return;
    this.camerasOpen = !this.camerasOpen;
    this.audio.playTabletToggle(this.camerasOpen);
    this.camStaticTimer = 0.25;

    if (this.camerasOpen) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.hallLights.left = false;
      this.hallLights.right = false;
      this.flashlightOn = false;
      // Banish Golden Freddy if he was inside the office!
      if (this.goldenActive) {
        this.goldenActive = false;
        this.props.goldenFreddyRig.root.visible = false;
      }
      this._checkCamEasterEggs(this.activeCamId);
    } else {
      // Check if Golden Freddy poster was triggered on CAM 2B
      if (this.goldenActive) {
        this.props.goldenFreddyRig.root.visible = true;
        this.goldenStareTimer = 0;
        this.triggerHallucination(0.55);
        this.audio.playWindowSting();
      }
      this._requestPointerLock();
    }
    this.ui.sync(this);
  }

  selectCamera(camId) {
    if (!this.camerasOpen || this.state !== 'PLAYING') return;
    this.activeCamId = camId;
    this.camStaticTimer = 0.22;
    this.audio.playStaticBurst(0.14, 0.22);
    this._checkCamEasterEggs(camId);
    this.ui.sync(this);
  }

  _checkCamEasterEggs(camId) {
    // 1. CAM 2B Golden Freddy Poster Easter Egg
    if (camId === '2B') {
      this.cam2bChecks++;
      if (!this.goldenActive && (this.cam2bChecks >= 3 || Math.random() < 0.14)) {
        this.props.cam2bPosterMesh.material.map = this.textures.goldenPoster;
        this.props.cam2bPosterMesh.material.needsUpdate = true;
        this.goldenActive = true;
        this.unlockSecret('goldenFreddy');
        this.audio.playFreddyLaugh(this.playerPos, this.playerPos, this.playerYaw);
      }
    }
    // 2. Pirate Cove "IT'S ME" sign mutation
    if (camId === '1C') {
      if (Math.random() < 0.22) {
        this.props.pirateSignMesh.material.map = this.textures.pirateSignItsMe;
        this.props.pirateSignMesh.material.needsUpdate = true;
        this.unlockSecret('pirateSign');
      } else {
        this.props.pirateSignMesh.material.map = this.textures.pirateSignNormal;
        this.props.pirateSignMesh.material.needsUpdate = true;
      }
    }
  }

  triggerHallucination(duration = 0.35) {
    this.hallucinationTimer = duration;
    this.ui.setHallucination(true);
  }

  triggerJumpscare(agent, golden = false) {
    if (this.state === 'JUMPSCARE' || this.state === 'GAMEOVER' || this.state === 'WIN') return;
    this._clearPhoneTimers();
    this.camerasOpen = false;
    this.flashlightOn = false;
    this.state = 'JUMPSCARE';
    this.jumpscareAgent = agent;
    this.jumpscareGolden = golden;
    this.jumpscareTimer = 1.35;

    if (golden) {
      this.props.goldenFreddyRig.root.visible = true;
      this.props.goldenFreddyRig.hips.position.y = 0.9;
      this.props.goldenFreddyRig.head.rotation.set(0, 0, 0);
    } else if (agent) {
      agent.rig.setScaryEyes(true);
      if (agent.rig.eyepatch) agent.rig.eyepatch.rotation.x = -1.3;
    }

    if (document.pointerLockElement) document.exitPointerLock();
    this.audio.playJumpscare(golden);
    this.ui.sync(this);
  }

  _triggerPowerOutage() {
    this._clearPhoneTimers();
    this.state = 'POWER_OUT';
    this.camerasOpen = false;
    this.doors.left = false;
    this.doors.right = false;
    this.hallLights.left = false;
    this.hallLights.right = false;
    this.flashlightOn = false;
    this.powerOutTimer = 0;
    this.powerOutStage = 0;
    this.toreadorIdx = 0;
    this.toreadorNoteTimer = 0;

    this.props.officeLight.intensity = 0;
    this.props.officeBulb.material.emissiveIntensity = 0;
    this.audio.playDoorSlam(false);
    this.audio.playPowerOut();

    // Stage Freddy either in the Left Doorway (if in office) or looming in front of player!
    const freddy = this.aiManager.getAgent('freddy');
    if (this._isPlayerInOffice()) {
      freddy.rig.root.position.set(-2.9, 0, 9.6);
      freddy.rig.root.rotation.y = Math.PI / 2;
    } else {
      const fwd = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
      freddy.rig.root.position.set(
        this.playerPos.x + fwd.x * 2.4,
        0,
        this.playerPos.z + fwd.z * 2.4
      );
      freddy.rig.root.lookAt(this.playerPos.x, 0, this.playerPos.z);
    }
    freddy.rig.setScaryEyes(true);
    freddy.state = 'DOOR_WAIT';

    this.ui.sync(this);
  }

  _trigger6AMWin() {
    this._clearPhoneTimers();
    this.state = 'WIN';
    this.camerasOpen = false;
    this.audio.play6AMChimes();
    if (document.pointerLockElement) document.exitPointerLock();

    if (this.night >= this.save.unlockedNight && this.night < 5) {
      this.save.unlockedNight = this.night + 1;
    }
    if (this.night === 5) {
      this.save.completed5 = true;
    }
    this._persistSave();
    this.ui.sync(this);
  }

  _interactWith(item) {
    if (!item) return;
    const t = TEXTS[this.lang];
    if (item.type === 'door') {
      this.toggleDoor(item.side);
    } else if (item.type === 'hallLight') {
      this.toggleHallLight(item.side);
    } else if (item.type === 'noseHonk') {
      this.audio.playNoseHonk();
      this.unlockSecret('noseHonk');
    } else if (item.type === 'cupcake') {
      this.audio.playNoseHonk();
      this.unlockSecret('cupcake');
    } else if (item.type === 'lorePoster') {
      this.audio.playButtonClick(false);
      this.showSubtitle(t.lore[item.loreKey], 7.5);
    } else if (item.type === 'tape') {
      item.group.visible = false;
      this.audio.playTapePickup();
      if (!this.save.tapes.includes(item.tapeId)) {
        this.save.tapes.push(item.tapeId);
        this._persistSave();
      }
      this.showSubtitle(t.tapes[item.tapeId], 8.0);
      if (this.save.tapes.length >= 3) {
        this.unlockSecret('tapesAll');
      }
    }
  }

  _requestPointerLock() {
    if (this.state === 'PLAYING' && !this.camerasOpen && document.pointerLockElement !== this.canvas) {
      this.canvas.requestPointerLock?.();
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.renderer.setSize(w, h);
      this.playerCam.aspect = w / h;
      this.playerCam.updateProjectionMatrix();
      this.cctvCam.aspect = w / h;
      this.cctvCam.updateProjectionMatrix();
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      this.ui.setPointerLockHint(!this.pointerLocked && this.state === 'PLAYING' && !this.camerasOpen);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      this.audio.init();
      if (this.state !== 'PLAYING' || this.camerasOpen) return;
      if (!this.pointerLocked) {
        this._requestPointerLock();
        this.isDraggingLook = true;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      }
      // Left click also interacts with hovered 3D object (like clicking door buttons or Freddy's nose!)
      if (e.button === 0 && this.lastHovered) {
        this._interactWith(this.lastHovered);
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDraggingLook = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.state !== 'PLAYING' || this.camerasOpen) return;
      const sens = 0.0022;
      if (this.pointerLocked) {
        this.playerYaw -= e.movementX * sens;
        this.playerPitch = Math.max(-1.35, Math.min(1.35, this.playerPitch - e.movementY * sens));
      } else if (this.isDraggingLook) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.playerYaw -= dx * sens * 1.4;
        this.playerPitch = Math.max(-1.35, Math.min(1.35, this.playerPitch - dy * sens * 1.4));
      }
    });

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys.add(code);

      if (code === 'Tab' || code === 'KeyM') {
        if (this.state === 'PLAYING') {
          e.preventDefault();
          this.toggleCameras();
        }
        return;
      }
      if (code === 'KeyP') {
        if (this.state === 'PLAYING' || this.state === 'PAUSED') {
          this.togglePause();
        }
        return;
      }
      if (this.state !== 'PLAYING') return;

      if (code === 'KeyF') this.toggleFlashlight();
      else if (code === 'KeyE') {
        if (this.lastHovered) this._interactWith(this.lastHovered);
      } else if (this._isPlayerNearOffice()) {
        if (code === 'KeyQ' || code === 'Digit1') this.toggleDoor('left');
        else if (code === 'KeyR' || code === 'Digit4') this.toggleDoor('right');
        else if (code === 'KeyZ' || code === 'Digit2') this.toggleHallLight('left');
        else if (code === 'KeyX' || code === 'Digit3') this.toggleHallLight('right');
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  _isPlayerInOffice() {
    return (
      this.playerPos.x > -2.35 &&
      this.playerPos.x < 2.35 &&
      this.playerPos.z > 8.0 &&
      this.playerPos.z < 12.15
    );
  }

  _isPlayerNearOffice() {
    return (
      this.playerPos.x > -3.4 &&
      this.playerPos.x < 3.4 &&
      this.playerPos.z > 7.6 &&
      this.playerPos.z < 12.2
    );
  }

  _initStaticNoiseCanvas() {
    this.noiseCanvas = document.getElementById('static-noise');
    this.noiseCtx = this.noiseCanvas ? this.noiseCanvas.getContext('2d') : null;
    if (this.noiseCanvas) {
      this.noiseCanvas.width = 256;
      this.noiseCanvas.height = 144;
    }
  }

  _drawStaticNoise(alpha) {
    if (!this.noiseCtx) return;
    const ctx = this.noiseCtx;
    const w = 256, h = 144;
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.random() * 255;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = Math.floor(alpha * 255);
    }
    ctx.putImageData(img, 0, 0);
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, (now - (this.lastFrame || now)) / 1000);
    this.lastFrame = now;
    this.clockTime += dt;

    if (this.state === 'MENU') {
      this._updateMenuScene(dt);
      this.renderer.render(this.scene, this.playerCam);
      return;
    }

    if (this.state === 'PLAYING') {
      this._updatePlaying(dt);
    } else if (this.state === 'POWER_OUT') {
      this._updatePowerOutage(dt);
    } else if (this.state === 'JUMPSCARE') {
      this._updateJumpscare(dt);
    }

    // Subtitle timer
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.ui.hideSubtitle();
    }

    // Hallucination overlay fade
    if (this.hallucinationTimer > 0) {
      this.hallucinationTimer -= dt;
      if (this.hallucinationTimer <= 0) this.ui.setHallucination(false);
    }

    // Animate doors, fan, backstage heads, kitchen pots
    this._animateWorldProps(dt);

    // Choose render camera (Live CCTV vs Player First-Person)
    if (this.camerasOpen && (this.state === 'PLAYING' || this.state === 'PAUSED')) {
      const camData = CAMERAS.find((c) => c.id === this.activeCamId) || CAMERAS[0];
      this.cctvCam.position.set(camData.pos[0], camData.pos[1], camData.pos[2]);
      const panOffset = Math.sin(this.clockTime * 0.55) * camData.panAmp;
      this.cctvCam.lookAt(
        camData.lookAt[0] + panOffset * 3.0,
        camData.lookAt[1],
        camData.lookAt[2]
      );
      this.cctvCam.fov = camData.fov;
      this.cctvCam.updateProjectionMatrix();
      this.cctvLight.position.copy(this.cctvCam.position);
      this.cctvLight.intensity = camData.audioOnly ? 0 : 2.1;

      if (this.camStaticTimer > 0) {
        this.camStaticTimer -= dt;
      }
      const staticAlpha = camData.audioOnly ? 0.88 : this.camStaticTimer > 0 ? 0.65 : 0.12;
      this._drawStaticNoise(staticAlpha);
      this.renderer.render(this.scene, this.cctvCam);
    } else {
      this.cctvLight.intensity = 0;
      if (this.state === 'GAMEOVER') {
        this._drawStaticNoise(0.62);
      } else {
        this._drawStaticNoise(0);
      }
      this.renderer.render(this.scene, this.playerCam);
    }
  }

  _updateMenuScene(dt) {
    // Dramatic live 3D menu shot looking at Freddy on the Show Stage!
    const t = this.clockTime;
    this.playerCam.position.set(0.4, 1.55, -10.8);
    this.playerCam.lookAt(0, 1.85, -14.2);

    const freddy = this.aiManager.getAgent('freddy');
    if (freddy) {
      freddy.rig.setScaryEyes(Math.sin(t * 2.1) > 0.78);
      if (Math.sin(t * 3.7) > 0.92) {
        freddy.rig.head.rotation.z = (Math.random() - 0.5) * 0.65;
        freddy.rig.head.rotation.y = (Math.random() - 0.5) * 0.5;
      } else {
        freddy.rig.head.rotation.z *= 0.85;
        freddy.rig.head.rotation.y = Math.sin(t * 0.6) * 0.15;
      }
    }
    this.props.stageSpots.forEach((s, i) => {
      s.intensity = i === 1 ? (Math.random() > 0.08 ? 3.2 : 0.4) : 1.0;
    });
    this.audio.updateAmbience({ inGame: false });
  }

  _updatePlaying(dt) {
    // 1. Night Clock (12 AM -> 6 AM)
    this.elapsedNight += dt;
    const newHour = Math.min(6, Math.floor(this.elapsedNight / HOUR_DURATION));
    if (newHour !== this.hour) {
      this.hour = newHour;
      if (this.hour >= 6) {
        this._trigger6AMWin();
        return;
      }
    }

    // 2. Power Usage & Drain
    let usage = 1;
    if (this.doors.left) usage++;
    if (this.doors.right) usage++;
    if (this.hallLights.left) usage++;
    if (this.hallLights.right) usage++;
    if (this.camerasOpen) usage++;

    const drainPerSec = 0.095 + (usage - 1) * 0.165;
    this.power = Math.max(0, this.power - drainPerSec * dt);
    if (this.power <= 0) {
      this._triggerPowerOutage();
      return;
    }

    // Flashlight Battery
    if (this.flashlightOn) {
      this.flashBattery = Math.max(0, this.flashBattery - 1.35 * dt);
      if (this.flashBattery <= 0) {
        this.flashlightOn = false;
        this.audio.playFlashlightClick();
      }
    } else {
      this.flashBattery = Math.min(100, this.flashBattery + 0.55 * dt);
    }

    // 3. Player Movement (disabled while viewing camera monitor)
    if (!this.camerasOpen) {
      this._updatePlayerMovement(dt);
      this._updateInteractionRaycast();
    } else {
      this.lastHovered = null;
      this.ui.setInteractPrompt(null);
    }

    // 4. Flashlight positioning & subtle flicker
    if (this.flashlightOn) {
      const flicker = this.flashBattery < 20 && Math.random() < 0.2 ? 0.3 : 1.0;
      this.flashlight.intensity = 4.6 * flicker;
      this.flashlight.position.copy(this.playerCam.position);
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.playerCam.quaternion);
      this.flashlight.target.position.copy(this.playerCam.position).addScaledVector(dir, 5);
    } else {
      this.flashlight.intensity = 0;
    }

    // 5. Golden Freddy stare check inside office
    if (this.goldenActive && !this.camerasOpen && this._isPlayerInOffice()) {
      this.goldenStareTimer += dt;
      if (this.goldenStareTimer > 2.8) {
        this.triggerJumpscare(null, true);
        return;
      }
    }

    // 6. Real-Time Animatronic AI Update
    const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.playerCam.quaternion);
    const playerInOffice = this._isPlayerInOffice();
    this.aiManager.update(dt, {
      playerPos: this.playerPos,
      playerYaw: this.playerYaw,
      playerInOffice,
      playerCrouching: this.crouching,
      flashlightOn: this.flashlightOn,
      cameraDir: camDir,
      doors: this.doors,
      hallLights: this.hallLights,
      activeCamId: this.activeCamId,
      camerasOpen: this.camerasOpen,
      hour: this.hour,
      worldColliders: this.staticColliders,
      onJumpscare: (agent) => this.triggerJumpscare(agent, false),
      onFoxyDoorHit: () => {
        this.power = Math.max(0, this.power - 4);
        this.camStaticTimer = 0.25;
      },
      onCameraDisrupt: (room) => {
        if (this.camerasOpen && this.activeCamId === room) {
          this.camStaticTimer = 0.35;
          this.audio.playStaticBurst(0.22, 0.25);
        }
      },
    });

    // 7. Audio Ambience
    const distOffice = Math.hypot(this.playerPos.x, this.playerPos.z - 10.2);
    const tension = this.aiManager.getHighestTension(this.playerPos);
    this.audio.updateAmbience({
      inGame: true,
      powerOut: false,
      distToOffice: distOffice,
      hallLightOn: this.hallLights.left || this.hallLights.right,
      inCameras: this.camerasOpen,
      tension,
    });

    this.ui.updateHUD(this, usage);
  }

  _updatePlayerMovement(dt) {
    this.crouching = this.keys.has('ControlLeft') || this.keys.has('ControlRight') || this.keys.has('KeyC');
    const wantsSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !this.crouching;

    let fwd = 0, strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;

    const moving = fwd !== 0 || strafe !== 0;
    const sprinting = moving && wantsSprint && this.stamina > 2;
    if (sprinting) {
      this.stamina = Math.max(0, this.stamina - 24 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + (moving ? 9 : 18) * dt);
    }

    const speed = this.crouching ? 1.85 : sprinting ? 5.25 : 3.25;

    if (moving) {
      const len = Math.hypot(fwd, strafe);
      fwd /= len;
      strafe /= len;

      const sinY = Math.sin(this.playerYaw);
      const cosY = Math.cos(this.playerYaw);
      // Forward vector in Three.js (-sin(yaw), -cos(yaw))
      const vx = (-sinY * fwd + cosY * strafe) * speed * dt;
      const vz = (-cosY * fwd - sinY * strafe) * speed * dt;

      this._movePlayerWithCollision(vx, vz);
      this.bobPhase += dt * (sprinting ? 14 : this.crouching ? 6 : 9);
    }

    // Elevated platform floor height (Show Stage & Pirate Cove)
    let targetFloorY = 0;
    for (const p of ELEVATED_PLATFORMS) {
      if (this.playerPos.x >= p.minX && this.playerPos.x <= p.maxX && this.playerPos.z >= p.minZ && this.playerPos.z <= p.maxZ) {
        if (p.height > targetFloorY) targetFloorY = p.height;
      }
    }
    this.playerPos.y += (targetFloorY - this.playerPos.y) * Math.min(1, dt * 12);

    const targetEye = this.crouching ? 0.98 : 1.65;
    this.eyeHeight += (targetEye - this.eyeHeight) * Math.min(1, dt * 10);
    const bob = moving ? Math.sin(this.bobPhase) * (sprinting ? 0.055 : 0.028) : 0;

    this.playerCam.position.set(this.playerPos.x, this.playerPos.y + this.eyeHeight + bob, this.playerPos.z);
    this.playerCam.rotation.order = 'YXZ';
    this.playerCam.rotation.y = this.playerYaw;
    this.playerCam.rotation.x = this.playerPitch;
  }

  _movePlayerWithCollision(dx, dz) {
    const r = 0.34;
    const colliders = [...this.staticColliders];
    // Dynamically block closed blast doors
    if (this.doors.left) colliders.push({ minX: -2.55, maxX: -2.25, minZ: 8.88, maxZ: 10.32 });
    if (this.doors.right) colliders.push({ minX: 2.25, maxX: 2.55, minZ: 8.88, maxZ: 10.32 });

    // Resolve X then Z for silky wall sliding
    this.playerPos.x += dx;
    for (const b of colliders) {
      if (
        this.playerPos.x + r > b.minX &&
        this.playerPos.x - r < b.maxX &&
        this.playerPos.z + r > b.minZ &&
        this.playerPos.z - r < b.maxZ
      ) {
        if (dx > 0) this.playerPos.x = b.minX - r;
        else if (dx < 0) this.playerPos.x = b.maxX + r;
      }
    }

    this.playerPos.z += dz;
    for (const b of colliders) {
      if (
        this.playerPos.x + r > b.minX &&
        this.playerPos.x - r < b.maxX &&
        this.playerPos.z + r > b.minZ &&
        this.playerPos.z - r < b.maxZ
      ) {
        if (dz > 0) this.playerPos.z = b.minZ - r;
        else if (dz < 0) this.playerPos.z = b.maxZ + r;
      }
    }
  }

  _updateInteractionRaycast() {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.playerCam);
    this.raycaster.far = 2.6;
    const meshes = this.interactables.filter((i) => !i.group || i.group.visible).map((i) => i.mesh);
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) {
      const hitMesh = hits[0].object;
      const item = this.interactables.find((i) => i.mesh === hitMesh);
      this.lastHovered = item;
      const label = this.lang === 'ru' ? item.labelRu : item.labelEn;
      this.ui.setInteractPrompt(`[E] ${label}`);
    } else {
      this.lastHovered = null;
      this.ui.setInteractPrompt(null);
    }
  }

  _updatePowerOutage(dt) {
    // Night clock keeps ticking — 6 AM can save you!
    this.elapsedNight += dt;
    if (Math.floor(this.elapsedNight / HOUR_DURATION) >= 6) {
      this._trigger6AMWin();
      return;
    }

    this.powerOutTimer += dt;
    this.audio.updateAmbience({ inGame: true, powerOut: true });
    const freddy = this.aiManager.getAgent('freddy');

    if (this.powerOutStage === 0 && this.powerOutTimer > 2.5) {
      this.powerOutStage = 1;
      this.powerOutTimer = 0;
    } else if (this.powerOutStage === 1) {
      // Toreador March music box with Freddy flickering in Left Door!
      this.toreadorNoteTimer -= dt;
      if (this.toreadorNoteTimer <= 0) {
        const [freq, dur] = TOREADOR_NOTES[this.toreadorIdx % TOREADOR_NOTES.length];
        this.audio.playToreadorNote(freq, dur);
        this.toreadorNoteTimer = dur * 0.92;
        this.toreadorIdx++;
        // Flicker Freddy spotlight on beat
        const beatOn = Math.random() > 0.35;
        if (this._isPlayerInOffice()) {
          this.props.leftHallLight.intensity = beatOn ? 1.8 : 0.0;
        } else {
          this.jumpscareLight.position.set(
            freddy.rig.root.position.x,
            1.9,
            freddy.rig.root.position.z
          ).lerp(this.playerCam.position, 0.35);
          this.jumpscareLight.intensity = beatOn ? 1.4 : 0.0;
        }
        freddy.rig.jaw.rotation.x = Math.random() * 0.35;
      }
      if (this.powerOutTimer > 10.5) {
        this.powerOutStage = 2;
        this.powerOutTimer = 0;
        this.props.leftHallLight.intensity = 0;
        this.jumpscareLight.intensity = 0;
        freddy.rig.root.visible = false;
      }
    } else if (this.powerOutStage === 2) {
      // Total blackout suspense
      if (this.powerOutTimer > 2.2 + Math.random() * 1.5) {
        freddy.rig.root.visible = true;
        this.triggerJumpscare(freddy, false);
      }
    }
  }

  _updateJumpscare(dt) {
    this.jumpscareTimer -= dt;
    const camPos = this.playerCam.position.clone();
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.playerCam.quaternion);
    const targetRig = this.jumpscareGolden ? this.props.goldenFreddyRig : this.jumpscareAgent?.rig;

    if (targetRig) {
      const dist = 0.62 + Math.sin(this.clockTime * 42) * 0.06;
      targetRig.root.position.set(
        camPos.x + forward.x * dist,
        camPos.y - 1.48 + Math.cos(this.clockTime * 36) * 0.05,
        camPos.z + forward.z * dist
      );
      targetRig.root.lookAt(camPos.x, targetRig.root.position.y, camPos.z);
      targetRig.head.rotation.z = Math.sin(this.clockTime * 55) * 0.34;
      targetRig.head.rotation.x = -0.14;
      targetRig.jaw.rotation.x = 0.45 + Math.abs(Math.sin(this.clockTime * 45)) * 0.35;
      targetRig.leftArm.shoulder.rotation.x = -1.45;
      targetRig.rightArm.shoulder.rotation.x = -1.45;
    }

    // Strobing horror spotlight + camera shake
    this.jumpscareLight.position.copy(camPos).addScaledVector(forward, 0.25);
    this.jumpscareLight.intensity = Math.random() > 0.25 ? 5.5 : 0.4;
    this.playerCam.rotation.z = (Math.random() - 0.5) * 0.14;

    if (this.jumpscareTimer <= 0) {
      this.playerCam.rotation.z = 0;
      this.jumpscareLight.intensity = 0;
      this.state = 'GAMEOVER';
      this.audio.playStaticBurst(0.8, 0.4);
      this.ui.sync(this);
    }
  }

  _animateWorldProps(dt) {
    const t = this.clockTime;
    const powered = this.power > 0 && this.state !== 'POWER_OUT';

    // Desk Fan spin & oscillation
    if (powered && this.props.fanBlades) {
      this.props.fanBlades.rotation.z += dt * 26;
      this.props.fanHead.rotation.y = Math.sin(t * 0.85) * 0.38;
    }

    // Blast doors smooth slam
    const targetLeftY = this.doors.left ? 1.21 : 3.62;
    const targetRightY = this.doors.right ? 1.21 : 3.62;
    this.props.leftDoorMesh.position.y += (targetLeftY - this.props.leftDoorMesh.position.y) * Math.min(1, dt * 18);
    this.props.rightDoorMesh.position.y += (targetRightY - this.props.rightDoorMesh.position.y) * Math.min(1, dt * 18);

    // Door button emissive feedback
    this.props.leftButtonMats.door.forEach((m) => m.emissive.setHex(this.doors.left ? 0x1fbf3a : 0x7a0d0d));
    this.props.rightButtonMats.door.forEach((m) => m.emissive.setHex(this.doors.right ? 0x1fbf3a : 0x7a0d0d));
    this.props.leftButtonMats.light.forEach((m) => m.emissive.setHex(this.hallLights.left ? 0xddeeff : 0x3b4048));
    this.props.rightButtonMats.light.forEach((m) => m.emissive.setHex(this.hallLights.right ? 0xddeeff : 0x3b4048));

    // Hall Lights with authentic subtle fluorescent flicker
    if (this.state !== 'POWER_OUT') {
      this.props.leftHallLight.intensity = this.hallLights.left ? (Math.random() > 0.06 ? 2.6 : 0.5) : 0;
      this.props.rightHallLight.intensity = this.hallLights.right ? (Math.random() > 0.06 ? 2.6 : 0.5) : 0;
      if (powered) {
        this.props.officeLight.intensity = Math.random() > 0.025 ? 1.9 : 1.05;
      }
    }

    // Pirate Cove Animated Curtains based on Foxy stage!
    const foxy = this.aiManager.getAgent('foxy');
    if (foxy) {
      const gap = foxy.foxyStage === 0 ? 0 : foxy.foxyStage === 1 ? 0.45 : 1.15;
      this.props.pirateCurtainL.position.z += (-7.55 - gap - this.props.pirateCurtainL.position.z) * Math.min(1, dt * 5);
      this.props.pirateCurtainR.position.z += (-4.85 + gap - this.props.pirateCurtainR.position.z) * Math.min(1, dt * 5);
    }

    // Backstage Easter Egg: Endo-01 and spare heads turn to stare at player when inside Backstage!
    const inBackstage = this.playerPos.x < -7.4 && this.playerPos.z < -9.2 && this.playerPos.z > -14.3;
    if (inBackstage) {
      this.unlockSecret('endoStare');
    }
    const endoHead = this.props.endoRig.head;
    if (inBackstage) {
      const dx = this.playerPos.x - (-11.4);
      const dz = this.playerPos.z - (-11.8);
      const targetAngle = Math.atan2(dx, dz) - Math.PI / 2;
      endoHead.rotation.y += (Math.max(-1.2, Math.min(1.2, targetAngle)) - endoHead.rotation.y) * Math.min(1, dt * 2.5);
      this.props.spareHeads.forEach((h) => {
        const ang = Math.atan2(this.playerPos.x - h.position.x, this.playerPos.z - h.position.z);
        h.rotation.y += (ang - h.rotation.y) * Math.min(1, dt * 2.2);
      });
    } else {
      endoHead.rotation.y *= 0.95;
    }

    // Kitchen pots sway if Chica is in the Kitchen
    const chica = this.aiManager.getAgent('chica');
    const chicaInKitchen = chica && chica.currentNode === 'KITCHEN_IN';
    this.props.kitchenPots.forEach((p, idx) => {
      p.rotation.z = chicaInKitchen ? Math.sin(t * 5 + idx) * 0.14 : Math.sin(t * 0.7 + idx) * 0.015;
    });

    // Collectible cassette tapes hover/spin subtly
    this.props.tapes.forEach((tp) => {
      if (!tp.collected) tp.group.rotation.y = t * 1.4;
    });
  }
}

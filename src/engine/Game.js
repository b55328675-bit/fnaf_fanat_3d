import * as THREE from 'three';
import {
  CAMERAS,
  ELEVATED_PLATFORMS,
  buildStaticColliders,
} from '../config/mapData.js';
import { createTextures } from './Textures.js';
import { AudioEngine } from './AudioEngine.js';
import { buildWorld } from './WorldBuilder.js';
import { PostFX } from './PostFX.js';
import { AnimatronicManager, NIGHT_AI_LEVELS } from '../entities/AnimatronicAI.js';
import { TEXTS } from '../config/locale.js';

const HOUR_DURATION = 45;
const STORAGE_KEY = 'fnaf3d_save_v1';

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

    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020204);
    this.scene.fog = new THREE.FogExp2(0x020205, 0.088);

    this.ambientLight = new THREE.AmbientLight(0x161b2e, 0.42);
    this.scene.add(this.ambientLight);

    this.playerCam = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 45);
    this.scene.add(this.playerCam);
    this.cctvCam = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 45);
    this.cctvLight = new THREE.PointLight(0xaad6b8, 2.0, 15, 1.35);
    this.scene.add(this.cctvLight);

    // 3D First-Person Handheld Flashlight Viewmodel
    this._buildFlashlightViewmodel();

    this.flashlight = new THREE.SpotLight(0xfff0d4, 0, 19, Math.PI / 5.4, 0.52, 1.3);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(512, 512);
    this.scene.add(this.flashlight, this.flashlight.target);

    // Under-chin horror rim light + strobe light for Jumpscares
    this.jumpscareLight = new THREE.PointLight(0xffdddd, 0, 5, 1.0);
    this.jumpscareRim = new THREE.PointLight(0xff2222, 0, 4, 1.0);
    this.scene.add(this.jumpscareLight, this.jumpscareRim);

    this.textures = createTextures();
    this.staticColliders = buildStaticColliders();
    const { interactables, animatedProps, wallMeshes } = buildWorld(this.scene, this.textures);
    this.interactables = interactables;
    this.props = animatedProps;
    this.wallMeshes = wallMeshes;
    this.raycaster = new THREE.Raycaster();

    this.aiManager = new AnimatronicManager(this.scene, this.textures, this.audio, this.staticColliders);
    this.postFX = new PostFX(this.renderer, this.scene, this.playerCam);

    // State
    this.state = 'MENU';
    this.night = 1;
    this.customAI = { freddy: 5, bonnie: 8, chica: 7, foxy: 6 };
    this.elapsedNight = 0;
    this.hour = 0;
    this.power = 100;
    this.flashBattery = 100;
    this.stamina = 100;
    this.breakerUsed = false;

    this.doors = { left: false, right: false };
    this.hallLights = { left: false, right: false };
    this.flashlightOn = false;
    this.camerasOpen = false;
    this.activeCamId = '1A';
    this.camStaticTimer = 0;
    this.hallucinationTimer = 0;

    this.playerPos = new THREE.Vector3(0, 0, 10.6);
    this.playerYaw = 0;
    this.playerPitch = 0;
    this.crouching = false;
    this.eyeHeight = 1.65;
    this.bobPhase = 0;
    this.keys = new Set();
    this.pointerLocked = false;
    this.isDraggingLook = false;
    this.lastMouse = { x: 0, y: 0 };

    this.goldenActive = false;
    this.goldenStareTimer = 0;
    this.cam2bChecks = 0;
    this.powerOutTimer = 0;
    this.powerOutStage = 0;
    this.toreadorIdx = 0;
    this.toreadorNoteTimer = 0;
    this.jumpscareAgent = null;
    this.jumpscareTimer = 0;
    this.jumpscareTotal = 1.48;
    this.jumpscareGolden = false;
    this.jumpscareOrigin = new THREE.Vector3();
    this.phoneTimers = [];
    this.subtitleTimer = 0;
    this.clockTime = 0;
    this.lastHovered = null;
    this.currentTension = 0;

    this._bindEvents();
    this._initStaticNoiseCanvas();
    this.ui.sync(this);
    this._loop(performance.now());
  }

  _buildFlashlightViewmodel() {
    const vm = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.021, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.75, roughness: 0.35 })
    );
    body.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.025, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0x262930, metalness: 0.85, roughness: 0.25 })
    );
    head.rotation.x = Math.PI / 2;
    head.position.z = -0.12;
    this.flashLensMat = new THREE.MeshBasicMaterial({ color: 0x222222 });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.032, 12), this.flashLensMat);
    lens.position.z = -0.151;
    lens.rotation.y = Math.PI;
    vm.add(body, head, lens);
    vm.position.set(0.24, -0.22, -0.34);
    vm.rotation.set(0.05, 0.06, 0);
    this.playerCam.add(vm);
    this.flashViewmodel = vm;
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
      if (item) this.ui.showToast(`★ ${item.title}`);
      this.ui.renderSecrets(this);
    }
  }

  setLanguage(lang) {
    this.lang = lang;
    this.ui.sync(this);
  }

  startNight(nightNum, customLevels = null) {
    this.audio.init();

    if (customLevels && customLevels.freddy === 1 && customLevels.bonnie === 9 && customLevels.chica === 8 && customLevels.foxy === 7) {
      this.unlockSecret('1987');
      this.state = 'PLAYING';
      this.triggerJumpscare(null, true);
      return;
    }

    this.night = nightNum;
    const levels = customLevels || NIGHT_AI_LEVELS[nightNum] || NIGHT_AI_LEVELS[5];
    this.aiManager.resetForNight(levels);

    this.playerPos.set(0, 0, 10.6);
    this.playerYaw = 0;
    this.playerPitch = -0.04;
    this.playerCam.fov = 72;
    this.playerCam.updateProjectionMatrix();
    this.playerCam.rotation.order = 'YXZ';
    this.playerCam.rotation.set(this.playerPitch, this.playerYaw, 0);
    this.crouching = false;
    this.eyeHeight = 1.65;

    this.elapsedNight = 0;
    this.hour = 0;
    this.power = 100;
    this.flashBattery = 100;
    this.stamina = 100;
    this.breakerUsed = false;
    this.props.breakerLever.rotation.x = 0;
    this.props.breakerLedMat.color.setHex(0x32d452);
    this.props.breakerLedMat.emissive.setHex(0x24c742);

    this.doors = { left: false, right: false };
    this.hallLights = { left: false, right: false };
    this.flashlightOn = false;
    this.flashlight.intensity = 0;
    this.flashLensMat.color.setHex(0x1b1d22);
    this.camerasOpen = false;
    this.activeCamId = '1A';
    this.camStaticTimer = 0;
    this.hallucinationTimer = 0;
    this.currentTension = 0;
    this.creakTimer = 14;

    this.goldenActive = false;
    this.goldenStareTimer = 0;
    this.cam2bChecks = 0;
    const gRig = this.props.goldenFreddyRig;
    gRig.root.visible = false;
    gRig.root.position.set(-1.35, 0.0, 8.95);
    gRig.root.rotation.set(0, 0.55, 0);
    gRig.hips.position.y = 0.22;
    gRig.torso.rotation.set(0.25, 0, -0.14);
    gRig.head.rotation.set(0.28, 0, 0.34);
    gRig.jaw.rotation.set(0.38, 0, 0);
    gRig.leftArm.shoulder.rotation.set(-0.35, 0, -0.18);
    gRig.rightArm.shoulder.rotation.set(-0.35, 0, 0.18);
    this.props.cam2bPosterMesh.material.map = this.textures.celebratePoster;
    this.props.cam2bPosterMesh.material.needsUpdate = true;
    this.props.pirateSignMesh.material.map = this.textures.pirateSignNormal;
    this.props.pirateSignMesh.material.needsUpdate = true;

    this.props.tapes.forEach((tp) => {
      tp.collected = this.save.tapes.includes(tp.id);
      tp.group.visible = !tp.collected;
    });

    this.jumpscareLight.intensity = 0;
    this.jumpscareRim.intensity = 0;
    this.props.officeLight.intensity = 2.0;
    this.props.officeBulb.material.emissiveIntensity = 1.0;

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
        this.audio.playPhoneSpeechBurst(3.2);
        this.showSubtitle(line, 5.8);
        if (idx === lines.length - 1) this.ui.setMuteCallVisible(false);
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
    this.flashlightOn = false;
    this.flashlight.intensity = 0;
    this.flashLensMat.color.setHex(0x1b1d22);
    this.playerCam.fov = 72;
    this.playerCam.updateProjectionMatrix();
    this.playerCam.rotation.order = 'YXZ';
    this.playerCam.rotation.z = 0;
    this.props.goldenFreddyRig.root.visible = false;
    this.props.officeLight.intensity = 2.0;
    this.jumpscareLight.intensity = 0;
    this.jumpscareRim.intensity = 0;
    if (document.pointerLockElement) document.exitPointerLock();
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
      if (this.goldenActive) {
        this.goldenActive = false;
        this.props.goldenFreddyRig.root.visible = false;
      }
      this._checkCamEasterEggs(this.activeCamId);
    } else {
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
    this.flashlight.intensity = 0;
    this.flashLensMat.color.setHex(0x1b1d22);
    this.state = 'JUMPSCARE';
    this.jumpscareAgent = agent;
    this.jumpscareGolden = golden;
    this.jumpscareTotal = 1.48;
    this.jumpscareTimer = this.jumpscareTotal;

    // Lock horizontal jumpscare anchor at player eye-level so face ALWAYS fills viewport!
    this.jumpscareCamPos = new THREE.Vector3(
      this.playerPos.x,
      this.playerPos.y + Math.max(1.38, this.eyeHeight),
      this.playerPos.z
    );
    this.jumpscareCamFwd = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw)).normalize();
    this.jumpscareCamRight = new THREE.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw)).normalize();

    const targetRig = golden ? this.props.goldenFreddyRig : agent?.rig;
    if (targetRig) {
      targetRig.root.visible = true;
      targetRig.hips.position.y = 1.04;
      targetRig.torso.rotation.set(0, 0, 0);
      targetRig.head.rotation.set(0, 0, 0);
      targetRig.leftLeg.hip.rotation.set(0, 0, 0);
      targetRig.leftLeg.knee.rotation.set(0, 0, 0);
      targetRig.rightLeg.hip.rotation.set(0, 0, 0);
      targetRig.rightLeg.knee.rotation.set(0, 0, 0);
      targetRig.setScaryEyes(true);
      targetRig.setEyelids(1.0);
      if (targetRig.eyepatch) targetRig.eyepatch.rotation.x = -1.35;
      this.jumpscareOrigin.copy(targetRig.root.position);
    }

    if (document.pointerLockElement) document.exitPointerLock();
    this.audio.playJumpscare(golden, agent?.id || 'freddy');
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

    const freddy = this.aiManager.getAgent('freddy');
    if (this._isPlayerInOffice()) {
      freddy.rig.root.position.set(-2.9, 0, 9.6);
      freddy.rig.root.rotation.y = Math.PI / 2;
    } else {
      const fwd = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
      freddy.rig.root.position.set(this.playerPos.x + fwd.x * 2.4, 0, this.playerPos.z + fwd.z * 2.4);
      freddy.rig.root.lookAt(this.playerPos.x, 0, this.playerPos.z);
    }
    freddy.rig.setScaryEyes(true);
    freddy.rig.setEyelids(1.0);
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
    if (this.night === 5) this.save.completed5 = true;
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
    } else if (item.type === 'breaker') {
      if (this.breakerUsed) {
        this.audio.playButtonClick(true);
        this.showSubtitle(this.lang === 'ru' ? 'Резервный генератор уже разряжен на эту ночь!' : 'Auxiliary breaker already depleted tonight!', 3.2);
      } else {
        this.breakerUsed = true;
        this.power = Math.min(100, this.power + 18);
        this.props.breakerLever.rotation.x = 0.7;
        this.props.breakerLedMat.color.setHex(0xd43232);
        this.props.breakerLedMat.emissive.setHex(0xa81818);
        this.audio.playGeneratorRestore();
        this.showSubtitle(this.lang === 'ru' ? 'Резервное питание подключено! (+18% энергии)' : 'Auxiliary power routed! (+18% Power)', 3.6);
      }
    } else if (item.type === 'tape') {
      item.group.visible = false;
      this.audio.playTapePickup();
      if (!this.save.tapes.includes(item.tapeId)) {
        this.save.tapes.push(item.tapeId);
        this._persistSave();
      }
      this.showSubtitle(t.tapes[item.tapeId], 8.0);
      if (this.save.tapes.length >= 3) this.unlockSecret('tapesAll');
    }
  }

  _requestPointerLock() {
    if (this.state === 'PLAYING' && !this.camerasOpen && document.pointerLockElement !== this.canvas) {
      this.canvas.requestPointerLock?.();
    }
  }

  _bindEvents() {
    window.addEventListener('pointerdown', () => this.audio.init(), { once: true });

    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.renderer.setSize(w, h);
      this.postFX.setSize(w, h);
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
      if (e.button === 0 && this.lastHovered) this._interactWith(this.lastHovered);
    });

    window.addEventListener('mouseup', () => { this.isDraggingLook = false; });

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
        if (this.state === 'PLAYING' || this.state === 'PAUSED') this.togglePause();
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

    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
  }

  _isPlayerInOffice() {
    return (
      this.playerPos.x > -2.35 && this.playerPos.x < 2.35 &&
      this.playerPos.z > 8.0 && this.playerPos.z < 12.15
    );
  }

  _isPlayerNearOffice() {
    return (
      this.playerPos.x > -3.4 && this.playerPos.x < 3.4 &&
      this.playerPos.z > 7.6 && this.playerPos.z < 12.2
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
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = Math.floor(alpha * 255);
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
      this.flashViewmodel.visible = false;
      this.postFX.setCamera(this.playerCam);
      this.postFX.render(dt, { time: this.clockTime, camMode: false, tension: 0.1, jumpscareActive: false, hallucination: false });
      return;
    }

    if (this.state === 'PLAYING') {
      this._updatePlaying(dt);
    } else if (this.state === 'POWER_OUT') {
      this._updatePowerOutage(dt);
    } else if (this.state === 'JUMPSCARE') {
      this._updateJumpscare(dt);
    }

    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.ui.hideSubtitle();
    }
    if (this.hallucinationTimer > 0) {
      this.hallucinationTimer -= dt;
      if (this.hallucinationTimer <= 0) this.ui.setHallucination(false);
    }

    this._animateWorldProps(dt);

    const isCamView = this.camerasOpen && (this.state === 'PLAYING' || this.state === 'PAUSED');
    this.flashViewmodel.visible = !isCamView && this.state === 'PLAYING';

    if (isCamView) {
      const camData = CAMERAS.find((c) => c.id === this.activeCamId) || CAMERAS[0];
      this.cctvCam.position.set(camData.pos[0], camData.pos[1], camData.pos[2]);
      const panOffset = Math.sin(this.clockTime * 0.55) * camData.panAmp;
      this.cctvCam.lookAt(camData.lookAt[0] + panOffset * 3.0, camData.lookAt[1], camData.lookAt[2]);
      this.cctvCam.fov = camData.fov;
      this.cctvCam.updateProjectionMatrix();
      this.cctvLight.position.copy(this.cctvCam.position);
      this.cctvLight.intensity = camData.audioOnly ? 0 : 2.2;

      if (this.camStaticTimer > 0) this.camStaticTimer -= dt;
      const staticAlpha = camData.audioOnly ? 0.88 : this.camStaticTimer > 0 ? 0.65 : 0.08;
      this._drawStaticNoise(staticAlpha);
      this.postFX.setCamera(this.cctvCam);
    } else {
      this.cctvLight.intensity = 0;
      this._drawStaticNoise(this.state === 'GAMEOVER' ? 0.65 : 0);
      this.postFX.setCamera(this.playerCam);
    }

    this.postFX.render(dt, {
      time: this.clockTime,
      camMode: isCamView,
      tension: this.currentTension,
      jumpscareActive: this.state === 'JUMPSCARE',
      hallucination: this.hallucinationTimer > 0,
    });
  }

  _updateMenuScene(dt) {
    const t = this.clockTime;
    this.playerCam.position.set(0.4, 1.55, -10.8);
    this.playerCam.lookAt(0, 1.85, -14.2);

    const freddy = this.aiManager.getAgent('freddy');
    if (freddy) {
      freddy.rig.setScaryEyes(Math.sin(t * 2.1) > 0.78);
      freddy.rig.setEyelids(Math.sin(t * 2.1) > 0.78 ? 1.0 : 0.2);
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
    this.audio.updateAmbience({ inGame: false, dt });
  }

  _updatePlaying(dt) {
    this.elapsedNight += dt;
    const newHour = Math.min(6, Math.floor(this.elapsedNight / HOUR_DURATION));
    if (newHour !== this.hour) {
      this.hour = newHour;
      if (this.hour >= 6) {
        this._trigger6AMWin();
        return;
      }
    }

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

    if (this.flashlightOn) {
      this.flashBattery = Math.max(0, this.flashBattery - 1.35 * dt);
      if (this.flashBattery <= 0) {
        this.flashlightOn = false;
        this.audio.playFlashlightClick();
      }
    } else {
      this.flashBattery = Math.min(100, this.flashBattery + 0.55 * dt);
    }

    if (!this.camerasOpen) {
      this._updatePlayerMovement(dt);
      this._updateInteractionRaycast();
    } else {
      this.lastHovered = null;
      this.ui.setInteractPrompt(null);
    }

    if (this.flashlightOn) {
      const flicker = this.flashBattery < 20 && Math.random() < 0.2 ? 0.3 : 1.0;
      this.flashlight.intensity = 5.0 * flicker;
      this.flashLensMat.color.setHex(0xfff5dc);
      const lensWorld = new THREE.Vector3(0.24, -0.22, -0.45).applyMatrix4(this.playerCam.matrixWorld);
      this.flashlight.position.copy(lensWorld);
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.playerCam.quaternion);
      this.flashlight.target.position.copy(this.playerCam.position).addScaledVector(dir, 6.5);
    } else {
      this.flashlight.intensity = 0;
      this.flashLensMat.color.setHex(0x1b1d22);
    }

    if (this.goldenActive && !this.camerasOpen && this._isPlayerInOffice()) {
      this.goldenStareTimer += dt;
      if (this.goldenStareTimer > 2.8) {
        this.triggerJumpscare(null, true);
        return;
      }
    }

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

    const distOffice = Math.hypot(this.playerPos.x, this.playerPos.z - 10.2);
    this.currentTension = this.aiManager.getHighestTension(this.playerPos);
    this.creakTimer = (this.creakTimer ?? 14) - dt;
    if (this.creakTimer <= 0) {
      this.creakTimer = 11 + Math.random() * 14;
      if (this.currentTension > 0.15 || !playerInOffice) {
        this.audio.playDistantCreak((Math.random() - 0.5) * 1.6);
      }
    }
    this.audio.updateAmbience({
      inGame: true,
      powerOut: false,
      distToOffice: distOffice,
      hallLightOn: this.hallLights.left || this.hallLights.right,
      inCameras: this.camerasOpen,
      tension: this.currentTension,
      dt,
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
    if (sprinting) this.stamina = Math.max(0, this.stamina - 24 * dt);
    else this.stamina = Math.min(100, this.stamina + (moving ? 9 : 18) * dt);

    const speed = this.crouching ? 1.85 : sprinting ? 5.25 : 3.25;

    if (moving) {
      const len = Math.hypot(fwd, strafe);
      fwd /= len; strafe /= len;
      const sinY = Math.sin(this.playerYaw);
      const cosY = Math.cos(this.playerYaw);
      this._movePlayerWithCollision((-sinY * fwd + cosY * strafe) * speed * dt, (-cosY * fwd - sinY * strafe) * speed * dt);
      this.bobPhase += dt * (sprinting ? 14 : this.crouching ? 6 : 9);
    }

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

    // Subtle flashlight viewmodel sway
    this.flashViewmodel.position.x = 0.24 + (moving ? Math.cos(this.bobPhase * 0.5) * 0.015 : 0);
    this.flashViewmodel.position.y = -0.22 + (moving ? Math.abs(Math.sin(this.bobPhase * 0.5)) * 0.014 : Math.sin(this.clockTime * 1.5) * 0.003);

    this.playerCam.position.set(this.playerPos.x, this.playerPos.y + this.eyeHeight + bob, this.playerPos.z);
    this.playerCam.rotation.order = 'YXZ';
    this.playerCam.rotation.y = this.playerYaw;
    this.playerCam.rotation.x = this.playerPitch;
  }

  _movePlayerWithCollision(dx, dz) {
    const r = 0.34;
    const colliders = [...this.staticColliders];
    if (this.doors.left) colliders.push({ minX: -2.55, maxX: -2.25, minZ: 8.88, maxZ: 10.32 });
    if (this.doors.right) colliders.push({ minX: 2.25, maxX: 2.55, minZ: 8.88, maxZ: 10.32 });

    this.playerPos.x += dx;
    for (const b of colliders) {
      if (this.playerPos.x + r > b.minX && this.playerPos.x - r < b.maxX && this.playerPos.z + r > b.minZ && this.playerPos.z - r < b.maxZ) {
        if (dx > 0) this.playerPos.x = b.minX - r;
        else if (dx < 0) this.playerPos.x = b.maxX + r;
      }
    }
    this.playerPos.z += dz;
    for (const b of colliders) {
      if (this.playerPos.x + r > b.minX && this.playerPos.x - r < b.maxX && this.playerPos.z + r > b.minZ && this.playerPos.z - r < b.maxZ) {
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
      const occluders = [...this.wallMeshes, this.props.leftDoorMesh, this.props.rightDoorMesh];
      const wallHits = this.raycaster.intersectObjects(occluders, false);
      if (wallHits.length > 0 && wallHits[0].distance < hits[0].distance - 0.04) {
        this.lastHovered = null;
        this.ui.setInteractPrompt(null);
        return;
      }
      const hitMesh = hits[0].object;
      const item = this.interactables.find((i) => i.mesh === hitMesh);
      this.lastHovered = item;
      this.ui.setInteractPrompt(`[E] ${this.lang === 'ru' ? item.labelRu : item.labelEn}`);
    } else {
      this.lastHovered = null;
      this.ui.setInteractPrompt(null);
    }
  }

  _updatePowerOutage(dt) {
    this.elapsedNight += dt;
    if (Math.floor(this.elapsedNight / HOUR_DURATION) >= 6) {
      this._trigger6AMWin();
      return;
    }

    this.powerOutTimer += dt;
    this.audio.updateAmbience({ inGame: true, powerOut: true, dt });
    const freddy = this.aiManager.getAgent('freddy');

    if (this.powerOutStage === 0 && this.powerOutTimer > 2.5) {
      this.powerOutStage = 1;
      this.powerOutTimer = 0;
    } else if (this.powerOutStage === 1) {
      this.toreadorNoteTimer -= dt;
      if (this.toreadorNoteTimer <= 0) {
        const [freq, dur] = TOREADOR_NOTES[this.toreadorIdx % TOREADOR_NOTES.length];
        this.audio.playToreadorNote(freq, dur);
        this.toreadorNoteTimer = dur * 0.92;
        this.toreadorIdx++;
        const beatOn = Math.random() > 0.35;
        if (this._isPlayerInOffice()) {
          this.props.leftHallLight.intensity = beatOn ? 2.0 : 0.0;
        } else {
          this.jumpscareLight.position.set(freddy.rig.root.position.x, 1.9, freddy.rig.root.position.z).lerp(this.playerCam.position, 0.35);
          this.jumpscareLight.intensity = beatOn ? 1.5 : 0.0;
        }
        freddy.rig.jaw.rotation.x = Math.random() * 0.38;
      }
      if (this.powerOutTimer > 10.5) {
        this.powerOutStage = 2;
        this.powerOutTimer = 0;
        this.props.leftHallLight.intensity = 0;
        this.jumpscareLight.intensity = 0;
        freddy.rig.root.visible = false;
      }
    } else if (this.powerOutStage === 2) {
      if (this.powerOutTimer > 2.2 + Math.random() * 1.5) {
        freddy.rig.root.visible = true;
        this.triggerJumpscare(freddy, false);
      }
    }
  }

  // CHOREOGRAPHED MULTI-PHASE 3D HORROR JUMPSCARE!
  _updateJumpscare(dt) {
    this.jumpscareTimer -= dt;
    const progress = 1 - Math.max(0, this.jumpscareTimer / this.jumpscareTotal);
    const targetRig = this.jumpscareGolden ? this.props.goldenFreddyRig : this.jumpscareAgent?.rig;
    const who = this.jumpscareGolden ? 'golden' : this.jumpscareAgent?.id;

    // Phase 1 (0..0.18): Violent FOV punch-in (72 -> 60) framing full screaming face, jaw & claws
    const fovEase = Math.min(1, progress / 0.18);
    this.playerCam.fov = 72 - fovEase * 12;
    this.playerCam.updateProjectionMatrix();

    const camPos = this.jumpscareCamPos || this.playerCam.position.clone();
    const forward = this.jumpscareCamFwd || new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw)).normalize();
    const right = this.jumpscareCamRight || new THREE.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw)).normalize();

    const lungePos = new THREE.Vector3(camPos.x + forward.x * 0.72, camPos.y - 2.07, camPos.z + forward.z * 0.72);

    if (targetRig) {
      // Phase 2 (0..0.24): Lunge from 1.20m right into 0.72m full-face close-up!
      const lungeT = Math.min(1, progress / 0.24);
      const easeOut = 1 - Math.pow(1 - lungeT, 3);
      const dist = 1.20 - easeOut * 0.48 + Math.sin(this.clockTime * 48) * 0.025;

      // Eyes/snout sit at root.y + 2.07m -> aligns eyes & roaring jaw inside center frame!
      lungePos.set(
        camPos.x + forward.x * dist,
        camPos.y - 2.07 + Math.cos(this.clockTime * 38) * 0.025,
        camPos.z + forward.z * dist
      );
      targetRig.root.position.copy(lungePos);
      targetRig.root.lookAt(camPos.x, lungePos.y, camPos.z);

      // Slight forward lunge + claws shoot UP toward upper screen edges so hands frame the face!
      targetRig.torso.rotation.x = 0.08 * easeOut;
      targetRig.leftArm.shoulder.rotation.x = -2.02 * easeOut;
      targetRig.leftArm.shoulder.rotation.z = -0.34;
      targetRig.leftArm.elbow.rotation.x = -0.55;
      targetRig.rightArm.shoulder.rotation.x = -2.02 * easeOut;
      targetRig.rightArm.shoulder.rotation.z = 0.34;
      targetRig.rightArm.elbow.rotation.x = -0.55;

      // Character-specific terrifying thrashing!
      if (who === 'golden') {
        targetRig.head.rotation.z = Math.sin(this.clockTime * 75) * 0.08;
        targetRig.head.rotation.x = -0.05;
        targetRig.jaw.rotation.x = 0.68;
        if (Math.random() < 0.25) this.triggerHallucination(0.08);
      } else if (who === 'foxy') {
        // Foxy swings his lethal steel hook across the lens!
        targetRig.rightArm.shoulder.rotation.x = -1.9 + Math.sin(progress * 18) * 0.55;
        targetRig.rightArm.shoulder.rotation.z = -0.35 + Math.cos(progress * 18) * 0.45;
        targetRig.head.rotation.z = Math.sin(this.clockTime * 62) * 0.32;
        targetRig.head.rotation.x = -0.05;
        targetRig.jaw.rotation.x = 0.58 + Math.abs(Math.sin(this.clockTime * 48)) * 0.28;
      } else if (who === 'chica') {
        // Chica unhinges beak wide exposing inner endo teeth & snaps sideways
        targetRig.head.rotation.z = (Math.random() > 0.5 ? 0.38 : -0.38) + Math.sin(this.clockTime * 55) * 0.18;
        targetRig.head.rotation.x = -0.04;
        targetRig.jaw.rotation.x = 0.72 + Math.sin(this.clockTime * 42) * 0.16;
      } else {
        // Freddy & Bonnie roaring thrash
        targetRig.head.rotation.z = Math.sin(this.clockTime * 64) * 0.30;
        targetRig.head.rotation.y = Math.cos(this.clockTime * 52) * 0.18;
        targetRig.head.rotation.x = -0.06;
        targetRig.jaw.rotation.x = 0.54 + Math.abs(Math.sin(this.clockTime * 46)) * 0.30;
      }
    }

    // Lock camera directly onto the screaming face + violent shake + harsh strobe rim light
    this.playerCam.position.copy(camPos).addScaledVector(right, Math.sin(this.clockTime * 52) * 0.025);
    this.playerCam.position.y += Math.sin(this.clockTime * 66) * 0.02;
    this.playerCam.lookAt(lungePos.x, camPos.y + 0.01, lungePos.z);
    this.playerCam.rotateZ(Math.sin(this.clockTime * 58) * 0.10);

    this.jumpscareLight.position.copy(camPos).addScaledVector(forward, 0.24).add(new THREE.Vector3(0, -0.25, 0));
    this.jumpscareLight.intensity = Math.random() > 0.22 ? 6.5 : 0.4;
    this.jumpscareRim.position.copy(camPos).addScaledVector(right, 0.45).addScaledVector(forward, 0.3);
    this.jumpscareRim.intensity = Math.random() > 0.4 ? 5.0 : 0.2;

    if (this.jumpscareTimer <= 0) {
      this.playerCam.fov = 72;
      this.playerCam.updateProjectionMatrix();
      this.playerCam.rotation.order = 'YXZ';
      this.playerCam.rotation.set(this.playerPitch, this.playerYaw, 0);
      this.jumpscareLight.intensity = 0;
      this.jumpscareRim.intensity = 0;
      this.state = 'GAMEOVER';
      this.audio.playStaticBurst(0.85, 0.45);
      this.ui.sync(this);
    }
  }

  _animateWorldProps(dt) {
    const t = this.clockTime;
    const powered = this.power > 0 && this.state !== 'POWER_OUT';

    if (powered && this.props.fanBlades) {
      this.props.fanBlades.rotation.z += dt * 26;
      this.props.fanHead.rotation.y = Math.sin(t * 0.85) * 0.38;
    }

    const targetLeftY = this.doors.left ? 1.21 : 3.62;
    const targetRightY = this.doors.right ? 1.21 : 3.62;
    this.props.leftDoorMesh.position.y += (targetLeftY - this.props.leftDoorMesh.position.y) * Math.min(1, dt * 18);
    this.props.rightDoorMesh.position.y += (targetRightY - this.props.rightDoorMesh.position.y) * Math.min(1, dt * 18);

    this.props.leftButtonMats.door.forEach((m) => m.emissive.setHex(this.doors.left ? 0x1fbf3a : 0x850f0f));
    this.props.rightButtonMats.door.forEach((m) => m.emissive.setHex(this.doors.right ? 0x1fbf3a : 0x850f0f));
    this.props.leftButtonMats.light.forEach((m) => m.emissive.setHex(this.hallLights.left ? 0xddeeff : 0x3b424d));
    this.props.rightButtonMats.light.forEach((m) => m.emissive.setHex(this.hallLights.right ? 0xddeeff : 0x3b424d));

    if (this.state !== 'POWER_OUT') {
      this.props.leftHallLight.intensity = this.hallLights.left ? (Math.random() > 0.06 ? 2.8 : 0.5) : 0;
      this.props.rightHallLight.intensity = this.hallLights.right ? (Math.random() > 0.06 ? 2.8 : 0.5) : 0;
      if (powered) {
        this.props.officeLight.intensity = Math.random() > 0.025 ? 2.0 : 1.05;
      }
    }

    const foxy = this.aiManager.getAgent('foxy');
    if (foxy) {
      const gap = foxy.foxyStage === 0 ? 0 : foxy.foxyStage === 1 ? 0.45 : 1.15;
      this.props.pirateCurtainL.position.z += (-7.55 - gap - this.props.pirateCurtainL.position.z) * Math.min(1, dt * 5);
      this.props.pirateCurtainR.position.z += (-4.85 + gap - this.props.pirateCurtainR.position.z) * Math.min(1, dt * 5);
    }

    const inBackstage = this.playerPos.x < -7.4 && this.playerPos.z < -9.2 && this.playerPos.z > -14.3;
    if (inBackstage) this.unlockSecret('endoStare');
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

    const chica = this.aiManager.getAgent('chica');
    const chicaInKitchen = chica && chica.currentNode === 'KITCHEN_IN';
    this.props.kitchenPots.forEach((p, idx) => {
      p.rotation.z = chicaInKitchen ? Math.sin(t * 5 + idx) * 0.14 : Math.sin(t * 0.7 + idx) * 0.015;
    });

    this.props.balloons.forEach((b, idx) => {
      b.rotation.z = Math.sin(t * 1.1 + idx) * 0.06;
    });

    this.props.tapes.forEach((tp) => {
      if (!tp.collected) tp.group.rotation.y = t * 1.4;
    });
  }
}

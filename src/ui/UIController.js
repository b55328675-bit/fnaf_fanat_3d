import { CAMERAS } from '../config/mapData.js';
import { TEXTS } from '../config/locale.js';

export class UIController {
  constructor() {
    this.game = null;
    this.el = {
      menuScreen: document.getElementById('menu-screen'),
      menuPanelMain: document.getElementById('menu-panel-main'),
      menuPanelNights: document.getElementById('menu-panel-nights'),
      menuPanelGuide: document.getElementById('menu-panel-guide'),
      menuPanelSecrets: document.getElementById('menu-panel-secrets'),
      hud: document.getElementById('hud'),
      cameraOverlay: document.getElementById('camera-overlay'),
      camMap: document.getElementById('cam-map'),
      camTitle: document.getElementById('cam-title'),
      camAudioOnly: document.getElementById('cam-audio-only'),
      introScreen: document.getElementById('intro-screen'),
      introTitle: document.getElementById('intro-title'),
      pauseScreen: document.getElementById('pause-screen'),
      winScreen: document.getElementById('win-screen'),
      winSubtitle: document.getElementById('win-subtitle'),
      paycheckBox: document.getElementById('paycheck-box'),
      gameOverScreen: document.getElementById('gameover-screen'),
      powerText: document.getElementById('power-text'),
      usageBars: document.getElementById('usage-bars'),
      flashText: document.getElementById('flash-text'),
      staminaFill: document.getElementById('stamina-fill'),
      crouchBadge: document.getElementById('crouch-badge'),
      timeText: document.getElementById('time-text'),
      nightText: document.getElementById('night-text'),
      interactPrompt: document.getElementById('interact-prompt'),
      pointerHint: document.getElementById('pointer-hint'),
      camToggleBtn: document.getElementById('cam-toggle-btn'),
      muteCallBtn: document.getElementById('mute-call-btn'),
      subtitleBox: document.getElementById('subtitle-box'),
      hallucination: document.getElementById('hallucination-overlay'),
      toast: document.getElementById('secret-toast'),
      secretsList: document.getElementById('secrets-list'),
      guideContent: document.getElementById('guide-content'),
      starsRow: document.getElementById('menu-stars'),
      continueBtn: document.getElementById('btn-continue'),
    };
    this.toastTimer = null;
  }

  bind(game) {
    this.game = game;

    // Language toggle
    document.getElementById('btn-lang').addEventListener('click', () => {
      game.setLanguage(game.lang === 'ru' ? 'en' : 'ru');
    });

    // Sound mute toggle
    const soundBtn = document.getElementById('btn-sound');
    soundBtn.addEventListener('click', () => {
      game.audio.init();
      game.audio.setMuted(!game.audio.muted);
      soundBtn.textContent = game.audio.muted ? '🔇' : '🔊';
    });

    // Main Menu navigation
    document.getElementById('btn-new-game').addEventListener('click', () => game.startNight(1));
    this.el.continueBtn.addEventListener('click', () => game.startNight(game.save.unlockedNight || 1));

    document.getElementById('btn-select-night').addEventListener('click', () => this._showMenuSub('nights'));
    document.getElementById('btn-guide').addEventListener('click', () => this._showMenuSub('guide'));
    document.getElementById('btn-secrets').addEventListener('click', () => {
      this.renderSecrets(game);
      this._showMenuSub('secrets');
    });

    document.querySelectorAll('.btn-back-menu').forEach((btn) => {
      btn.addEventListener('click', () => this._showMenuSub('main'));
    });

    // Night 1..5 quick buttons
    document.querySelectorAll('.btn-night-pick').forEach((btn) => {
      btn.addEventListener('click', () => {
        const n = parseInt(btn.dataset.night, 10);
        game.startNight(n);
      });
    });

    // Custom Night AI adjusters
    document.querySelectorAll('.ai-adj').forEach((btn) => {
      btn.addEventListener('click', () => {
        const who = btn.dataset.who;
        const delta = parseInt(btn.dataset.delta, 10);
        game.customAI[who] = Math.max(0, Math.min(20, game.customAI[who] + delta));
        document.getElementById(`ai-val-${who}`).textContent = game.customAI[who];
      });
    });

    document.getElementById('btn-start-custom').addEventListener('click', () => {
      game.startNight(6, { ...game.customAI });
    });

    // HUD buttons
    this.el.camToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      game.toggleCameras();
    });
    this.el.muteCallBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      game.mutePhoneCall();
    });

    // Pause / Win / GameOver buttons
    document.getElementById('btn-resume').addEventListener('click', () => game.togglePause());
    document.getElementById('btn-pause-restart').addEventListener('click', () => game.startNight(game.night));
    document.getElementById('btn-pause-menu').addEventListener('click', () => game.returnToMenu());
    document.getElementById('btn-retry').addEventListener('click', () => game.startNight(game.night));
    document.getElementById('btn-gameover-menu').addEventListener('click', () => game.returnToMenu());
    document.getElementById('btn-next-night').addEventListener('click', () => {
      const next = Math.min(5, game.night + 1);
      game.startNight(next);
    });
    document.getElementById('btn-win-menu').addEventListener('click', () => game.returnToMenu());

    this._buildCameraMap();
    this.renderSecrets(game);
    this.sync(game);
  }

  _showMenuSub(which) {
    this.el.menuPanelMain.classList.toggle('hidden', which !== 'main');
    this.el.menuPanelNights.classList.toggle('hidden', which !== 'nights');
    this.el.menuPanelGuide.classList.toggle('hidden', which !== 'guide');
    this.el.menuPanelSecrets.classList.toggle('hidden', which !== 'secrets');
  }

  _buildCameraMap() {
    const map = this.el.camMap;
    map.querySelectorAll('.cam-btn').forEach((n) => n.remove());
    for (const cam of CAMERAS) {
      const btn = document.createElement('button');
      btn.className = 'cam-btn';
      btn.dataset.cam = cam.id;
      btn.style.left = `${cam.mapX}%`;
      btn.style.top = `${cam.mapY}%`;
      btn.textContent = cam.id;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.game?.selectCamera(cam.id);
      });
      map.appendChild(btn);
    }
  }

  renderSecrets(game) {
    const t = TEXTS[game.lang];
    const unlockedCount = Object.keys(game.save.secrets).length;
    document.getElementById('secrets-counter').textContent = `${unlockedCount} / ${t.secretsList.length}`;
    this.el.secretsList.innerHTML = t.secretsList
      .map((s) => {
        const found = !!game.save.secrets[s.id];
        return `<div class="secret-item ${found ? 'found' : ''}">
          <div class="secret-title">${found ? '★' : '☆'} ${s.title}</div>
          <div class="secret-desc">${found ? s.desc : (game.lang === 'ru' ? '??? (Найдите в пиццерии)' : '??? (Discover inside pizzeria)')}</div>
        </div>`;
      })
      .join('');
  }

  showIntro(night, label) {
    this.el.introTitle.textContent = `12:00 AM\n${label}`;
    this.el.introScreen.classList.remove('hidden');
  }

  setMuteCallVisible(visible) {
    this.el.muteCallBtn.classList.toggle('hidden', !visible);
  }

  showSubtitle(text) {
    this.el.subtitleBox.textContent = text;
    this.el.subtitleBox.classList.remove('hidden');
  }

  hideSubtitle() {
    this.el.subtitleBox.classList.add('hidden');
  }

  setInteractPrompt(text) {
    if (text) {
      this.el.interactPrompt.textContent = text;
      this.el.interactPrompt.classList.remove('hidden');
    } else {
      this.el.interactPrompt.classList.add('hidden');
    }
  }

  setPointerLockHint(show) {
    this.el.pointerHint.classList.toggle('hidden', !show);
  }

  setHallucination(show) {
    this.el.hallucination.classList.toggle('hidden', !show);
  }

  showToast(text) {
    this.el.toast.textContent = text;
    this.el.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.add('hidden');
    }, 4200);
  }

  updateHUD(game, usage) {
    const t = TEXTS[game.lang];
    const dispHour = game.hour === 0 ? 12 : game.hour;
    this.el.timeText.textContent = `${dispHour} ${t.am}`;
    this.el.nightText.textContent = game.night === 6 ? t.customNight : `${t.nightLabel} ${game.night}`;
    this.el.powerText.textContent = `${t.powerLeft} ${Math.ceil(game.power)}%`;
    this.el.flashText.textContent = `${t.flashlight} ${Math.ceil(game.flashBattery)}%`;
    this.el.staminaFill.style.width = `${game.stamina}%`;
    this.el.crouchBadge.classList.toggle('hidden', !game.crouching);

    const bars = this.el.usageBars.children;
    for (let i = 0; i < bars.length; i++) {
      bars[i].classList.toggle('active', i < usage);
    }

    // Update "YOU" dot on camera mini-map
    const youDot = document.getElementById('cam-you-dot');
    if (youDot && game.camerasOpen) {
      // Map world X [-12.5..13] -> [8%..92%], Z [-16.2..12.2] -> [8%..92%]
      const mx = 8 + ((game.playerPos.x + 12.5) / 25.5) * 84;
      const mz = 8 + ((game.playerPos.z + 16.2) / 28.4) * 84;
      youDot.style.left = `${Math.max(5, Math.min(95, mx))}%`;
      youDot.style.top = `${Math.max(5, Math.min(95, mz))}%`;
    }
  }

  sync(game) {
    const t = TEXTS[game.lang];
    const st = game.state;

    // Localized static labels
    document.getElementById('menu-sub').textContent = t.titleSub;
    document.getElementById('btn-new-game').textContent = t.newGame;
    this.el.continueBtn.textContent = `${t.continueGame} (${t.nightLabel} ${game.save.unlockedNight || 1})`;
    this.el.continueBtn.classList.toggle('hidden', (game.save.unlockedNight || 1) <= 1);
    document.getElementById('btn-select-night').textContent = t.selectNight;
    document.getElementById('btn-guide').textContent = t.controlsBtn;
    document.getElementById('btn-secrets').textContent = `${t.secretsBtn} (${Object.keys(game.save.secrets).length}/7)`;
    document.getElementById('btn-start-custom').textContent = t.startCustom;
    document.getElementById('custom-title').textContent = t.customNight;
    document.getElementById('guide-title').textContent = t.controlsBtn;
    document.getElementById('secrets-title').textContent = t.secretsBtn;
    this.el.guideContent.innerHTML = t.guideHtml;
    document.querySelectorAll('.btn-back-menu').forEach((b) => (b.textContent = t.back));

    document.getElementById('usage-label').textContent = t.usage;
    this.el.crouchBadge.textContent = t.crouching;
    this.el.camToggleBtn.textContent = game.camerasOpen ? t.camCloseBtn : t.camOpenBtn;
    this.el.muteCallBtn.textContent = t.muteCall;
    this.el.pointerHint.textContent = t.clickToLock;
    document.getElementById('controls-footer').textContent = t.controlsHint;

    document.getElementById('pause-title').textContent = t.pauseTitle;
    document.getElementById('btn-resume').textContent = t.resume;
    document.getElementById('btn-pause-restart').textContent = t.restartNight;
    document.getElementById('btn-pause-menu').textContent = t.mainMenu;

    document.getElementById('gameover-title').textContent = t.gameOverTitle;
    document.getElementById('gameover-sub').textContent = t.gameOverSub;
    document.getElementById('btn-retry').textContent = t.retryNight;
    document.getElementById('btn-gameover-menu').textContent = t.mainMenu;

    document.getElementById('btn-next-night').textContent = t.nextNight;
    document.getElementById('btn-win-menu').textContent = t.mainMenu;
    this.el.winSubtitle.textContent = t.winSub;
    document.getElementById('paycheck-title').textContent = t.paycheckTitle;
    document.getElementById('paycheck-text').textContent = t.paycheckText;

    // Stars on Menu
    let stars = '';
    if (game.save.completed5) stars += '★ ';
    if (Object.keys(game.save.secrets).length >= 7) stars += '★ ';
    this.el.starsRow.textContent = stars;

    // Screen visibility
    this.el.menuScreen.classList.toggle('hidden', st !== 'MENU');
    this.el.introScreen.classList.toggle('hidden', st !== 'INTRO');
    this.el.hud.classList.toggle('hidden', st !== 'PLAYING' && st !== 'POWER_OUT');
    this.el.cameraOverlay.classList.toggle('hidden', !game.camerasOpen || st !== 'PLAYING');
    this.el.pauseScreen.classList.toggle('hidden', st !== 'PAUSED');
    this.el.winScreen.classList.toggle('hidden', st !== 'WIN');
    this.el.gameOverScreen.classList.toggle('hidden', st !== 'GAMEOVER');

    if (st === 'WIN') {
      const showPaycheck = game.night === 5;
      this.el.paycheckBox.classList.toggle('hidden', !showPaycheck);
      document.getElementById('btn-next-night').classList.toggle('hidden', game.night >= 5);
    }

    // Active camera highlight & Audio-only overlay
    const camData = CAMERAS.find((c) => c.id === game.activeCamId) || CAMERAS[0];
    this.el.camTitle.textContent = `${camData.name} — ${game.lang === 'ru' ? camData.labelRu : camData.labelEn}`;
    this.el.camAudioOnly.textContent = t.camAudioOnly;
    this.el.camAudioOnly.classList.toggle('hidden', !camData.audioOnly);

    this.el.camMap.querySelectorAll('.cam-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cam === game.activeCamId);
    });
  }
}

// メニュー、ステージ選択、設定、ポーズ、リザルト画面の制御
import { formatTime } from './utils.js';

const STORAGE_KEY = 'neon-breach-settings-v1';

export class UI {
  constructor(game, data) {
    this.game = game;
    this.data = data;
    this.screens = ['menu', 'levelselect', 'settings', 'controls', 'pause', 'gameover', 'victory', 'loading'];
    this.settingsReturn = 'menu';
    this.toastTimer = null;
    this.settings = this.loadSettings();
    this.bind();
    this.buildLevelCards();
    this.syncSettingsForm();
    this.applySettings(false);
  }

  loadSettings() {
    const config = this.data.config;
    const defaults = {
      sensitivity: 1,
      fov: config.player.fov,
      quality: 'auto',
      scale: config.render.renderScale,
      volume: config.audio.masterVolume,
      fps: false,
      invert: false,
      adaptive: config.render.adaptiveResolution,
    };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return { ...defaults, ...saved };
    } catch (err) {
      return defaults;
    }
  }

  saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch (err) { /* ストレージが使えなくてもゲームは動作 */ }
  }

  bind() {
    const on = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };
    on('btn-start', () => this.game.startRun(this.game.selectedLevelId));
    on('btn-levels', () => this.showLevelSelect());
    on('btn-settings', () => this.openSettings('menu'));
    on('btn-controls', () => this.setScreen('controls'));
    on('btn-resume', () => this.game.resume());
    on('btn-pause-settings', () => this.openSettings('pause'));
    on('btn-quit', () => this.game.quitToMenu());
    on('btn-retry', () => this.game.startRun(this.game.currentLevelId));
    on('btn-go-menu', () => this.game.quitToMenu());
    on('btn-again', () => this.game.startRun(this.game.currentLevelId));
    on('btn-victory-menu', () => this.game.quitToMenu());
    document.querySelectorAll('.btn-close').forEach((btn) => {
      btn.addEventListener('click', () => {
        const back = btn.dataset.back;
        if (back === 'pause' && this.game.state === 'paused') {
          this.setScreen('pause');
        } else {
          this.showMenu();
        }
      });
    });

    const sens = document.getElementById('set-sens');
    const fov = document.getElementById('set-fov');
    const quality = document.getElementById('set-quality');
    const scale = document.getElementById('set-scale');
    const vol = document.getElementById('set-vol');
    const fps = document.getElementById('set-fps');
    const invert = document.getElementById('set-invert');

    sens.addEventListener('input', () => {
      this.settings.sensitivity = Number(sens.value);
      document.getElementById('sens-val').textContent = Number(sens.value).toFixed(2);
      this.applySettings();
    });
    fov.addEventListener('input', () => {
      this.settings.fov = Number(fov.value);
      document.getElementById('fov-val').textContent = String(fov.value);
      this.applySettings();
    });
    quality.addEventListener('change', () => {
      this.settings.quality = quality.value;
      const presets = {
        high: { scale: 1.0, adaptive: false },
        medium: { scale: 0.8, adaptive: true },
        low: { scale: 0.6, adaptive: true },
        auto: { scale: 0.75, adaptive: true },
        manual: { scale: this.settings.scale, adaptive: false },
      };
      const preset = presets[quality.value] || presets.auto;
      this.settings.scale = preset.scale;
      this.settings.adaptive = preset.adaptive;
      scale.value = String(Math.round(preset.scale * 100));
      document.getElementById('scale-val').textContent = `${Math.round(preset.scale * 100)}%`;
      this.applySettings();
    });
    scale.addEventListener('input', () => {
      this.settings.scale = Number(scale.value) / 100;
      this.settings.quality = 'manual';
      this.settings.adaptive = false;
      quality.value = 'manual';
      document.getElementById('scale-val').textContent = `${scale.value}%`;
      this.applySettings();
    });
    vol.addEventListener('input', () => {
      this.settings.volume = Number(vol.value) / 100;
      document.getElementById('vol-val').textContent = `${vol.value}%`;
      this.applySettings();
    });
    fps.addEventListener('change', () => {
      this.settings.fps = fps.checked;
      this.applySettings();
    });
    invert.addEventListener('change', () => {
      this.settings.invert = invert.checked;
      this.applySettings();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape') return;
      const active = document.querySelector('.screen.active');
      if (!active) return;
      if (active.id === 'settings' || active.id === 'controls' || active.id === 'levelselect') {
        e.preventDefault();
        if (active.id === 'settings' && this.settingsReturn === 'pause' && this.game.state === 'paused') {
          this.setScreen('pause');
        } else {
          this.showMenu();
        }
      }
    });
  }

  syncSettingsForm() {
    const s = this.settings;
    document.getElementById('set-sens').value = String(s.sensitivity);
    document.getElementById('sens-val').textContent = Number(s.sensitivity).toFixed(2);
    document.getElementById('set-fov').value = String(s.fov);
    document.getElementById('fov-val').textContent = String(s.fov);
    document.getElementById('set-quality').value = s.quality;
    document.getElementById('set-scale').value = String(Math.round(s.scale * 100));
    document.getElementById('scale-val').textContent = `${Math.round(s.scale * 100)}%`;
    document.getElementById('set-vol').value = String(Math.round(s.volume * 100));
    document.getElementById('vol-val').textContent = `${Math.round(s.volume * 100)}%`;
    document.getElementById('set-fps').checked = s.fps;
    document.getElementById('set-invert').checked = s.invert;
  }

  applySettings(save = true) {
    if (save) this.saveSettings();
    this.game.applySettings(this.settings);
  }

  setScreen(name) {
    this.screens.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('active', id === name);
    });
  }

  hideScreens() {
    this.screens.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('active');
    });
  }

  showMenu() {
    this.game.showMenu();
    this.setScreen('menu');
    this.updateMenuCard();
    this.game.hud.hide();
  }

  showLevelSelect() {
    this.updateLevelSelection();
    this.setScreen('levelselect');
  }

  openSettings(returnTo) {
    this.settingsReturn = returnTo;
    const close = document.querySelector('#settings .btn-close');
    close.dataset.back = returnTo === 'pause' ? 'pause' : 'menu';
    close.textContent = returnTo === 'pause' ? 'ポーズに戻る' : 'メニューに戻る';
    this.syncSettingsForm();
    this.setScreen('settings');
  }

  updateMenuCard() {
    const level = this.data.levels.find((l) => l.id === this.game.selectedLevelId) || this.data.levels[0];
    if (!level) return;
    document.getElementById('menu-level-code').textContent = level.code || 'SECTOR';
    document.getElementById('menu-level-name').textContent = level.name;
    document.getElementById('menu-level-desc').textContent = level.description || '';
    document.getElementById('menu-wave-count').textContent = String(this.data.waves.length);
    document.getElementById('menu-weapon-count').textContent = String(this.data.weapons.length);
  }

  buildLevelCards() {
    const wrap = document.getElementById('level-cards');
    if (!wrap) return;
    wrap.innerHTML = '';
    this.data.levels.forEach((level) => {
      const card = document.createElement('div');
      card.className = 'level-card';
      card.dataset.id = level.id;
      card.innerHTML = `
        <div class="check">SELECTED</div>
        <div class="level-card-code">${level.code || 'SECTOR'}</div>
        <h3></h3>
        <p></p>
        <div class="level-card-meta">
          <span>AREA <strong>${level.size.w}×${level.size.d}</strong></span>
          <span>SPAWNS <strong>${level.spawnPoints.length}</strong></span>
          <span>WAVES <strong>${this.data.waves.length}</strong></span>
        </div>`;
      card.querySelector('h3').textContent = level.name;
      card.querySelector('p').textContent = level.description || '';
      card.addEventListener('click', () => {
        this.game.selectedLevelId = level.id;
        this.updateLevelSelection();
        this.updateMenuCard();
      });
      wrap.appendChild(card);
    });
    const actions = document.createElement('div');
    actions.className = 'level-actions';
    actions.innerHTML = '<button id="btn-level-start" class="btn btn-primary">このステージで開始</button>';
    actions.querySelector('button').addEventListener('click', () => this.game.startRun(this.game.selectedLevelId));
    wrap.parentElement.appendChild(actions);
    this.updateLevelSelection();
  }

  updateLevelSelection() {
    document.querySelectorAll('.level-card').forEach((card) => {
      card.classList.toggle('selected', card.dataset.id === this.game.selectedLevelId);
    });
  }

  showPause() {
    document.getElementById('pause-score').textContent = this.game.score.toLocaleString('ja-JP');
    document.getElementById('pause-wave').textContent = String(Math.min(this.game.waveNumber, this.data.waves.length));
    this.setScreen('pause');
  }

  hidePause() {
    const pause = document.getElementById('pause');
    if (pause) pause.classList.remove('active');
  }

  showGameOver(stats) {
    document.getElementById('go-score').textContent = stats.score.toLocaleString('ja-JP');
    document.getElementById('go-wave').textContent = String(stats.wave);
    document.getElementById('go-kills').textContent = String(stats.kills);
    document.getElementById('go-acc').textContent = `${stats.accuracy}%`;
    this.setScreen('gameover');
  }

  showVictory(stats) {
    document.getElementById('vi-score').textContent = stats.score.toLocaleString('ja-JP');
    document.getElementById('vi-kills').textContent = String(stats.kills);
    document.getElementById('vi-acc').textContent = `${stats.accuracy}%`;
    document.getElementById('vi-time').textContent = formatTime(stats.time);
    this.setScreen('victory');
  }

  toast(message, duration = 2.2) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.classList.remove('hidden');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add('hidden'), duration * 1000);
  }

  setLoadingProgress(progress, text) {
    document.getElementById('loading-fill').style.width = `${Math.round(progress * 100)}%`;
    if (text) document.getElementById('loading-text').textContent = text;
  }

  showLoadingError(message) {
    const text = document.getElementById('loading-text');
    text.classList.add('error');
    text.textContent = `起動に失敗しました\n\n${message}\n\nローカルサーバー（run.sh / run.bat / run.py）経由で開いているか、JSONの書き方を確認してください。`;
    const inner = document.querySelector('.loading-inner');
    if (!document.getElementById('btn-reload')) {
      const btn = document.createElement('button');
      btn.id = 'btn-reload';
      btn.className = 'btn';
      btn.style.marginTop = '18px';
      btn.textContent = '再読み込み';
      btn.addEventListener('click', () => window.location.reload());
      inner.appendChild(btn);
    }
  }
}

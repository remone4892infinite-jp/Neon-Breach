// ゲーム全体の進行、描画ループ、状態管理
import * as THREE from 'three';
import { Level } from './level.js';
import { Player } from './player.js';
import { WeaponSystem } from './weapons.js';
import { EnemyManager } from './enemies.js';
import { PickupManager } from './pickups.js';
import { WaveManager } from './waves.js';
import { Effects } from './effects.js';
import { HUD } from './hud.js';
import { AudioSystem } from './audio.js';
import { Input } from './input.js';
import { clamp, damp, lerp } from './utils.js';

const TIPS = [
  'WASD で移動 <span class="dot">•</span> <kbd>Shift</kbd> でスプリント',
  '左クリックで射撃 <span class="dot">•</span> <kbd>R</kbd> でリロード',
  '<kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> で武器切替 <span class="dot">•</span> 右クリックでエイム',
  '遮蔽物の裏でシールドの回復を待とう',
  '連続キルでコンボ倍率が上がる',
];

export class Game {
  constructor(canvas, data) {
    this.canvas = canvas;
    this.data = data;
    this.selectedLevelId = data.levels[0].id;
    this.currentLevelId = data.levels[0].id;
    this.state = 'boot';
    this.time = 0;
    this.lastTime = 0;
    this.fps = 60;
    this.frameTime = 0;
    this.currentScale = data.config.render.renderScale;
    this.adaptiveTimer = 0;
    this.menuAngle = 0;
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.runTime = 0;
    this.deathTimer = 0;
    this.hadLock = false;
    this.tipIndex = 0;
    this.tipTimer = 0;
    this.stats = { shots: 0, hits: 0, kills: 0, damageDealt: 0, wavesCleared: 0 };
    this.settings = {
      sensitivity: 1,
      fov: data.config.player.fov,
      volume: data.config.audio.masterVolume,
      adaptive: data.config.render.adaptiveResolution,
      fps: false,
      scale: data.config.render.renderScale,
      invert: false,
    };
    this.renderInfo = { calls: 0, triangles: 0 };
    this.level = null;
    this.waves = null;
    this.player = null;
    this.enemies = null;
    this.pickups = null;
    this.ui = null;
  }

  async init() {
    this.setupRenderer();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04060c);
    this.scene.fog = new THREE.Fog(0x060a14, 16, 72);
    this.camera = new THREE.PerspectiveCamera(this.data.config.player.fov, window.innerWidth / window.innerHeight, 0.05, 220);
    this.camera.rotation.order = 'YXZ';

    const hemi = new THREE.HemisphereLight(0xbfe8ff, 0x2a1a38, 2.0);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xbfe8ff, 1.3);
    dir.position.set(8, 14, 6);
    this.scene.add(dir);
    this.menuLight = new THREE.PointLight(0x8fd8ff, 0, 26);
    this.scene.add(this.menuLight);

    this.hud = new HUD(this);
    this.audio = new AudioSystem(this.data.config.audio.masterVolume);
    this.input = new Input(this.canvas);
    this.effects = new Effects(this.scene, this.data.config);
    this.weapons = new WeaponSystem(this);
    this.loadLevel(this.selectedLevelId);
    this.state = 'menu';
    this.bindInput();
    window.addEventListener('resize', () => this.resize());
    this.resize();

    this.lastTime = performance.now();
    const loop = (now) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = clamp(rawDt, 0.0001, 0.1);
      this.fps = this.fps * 0.92 + (1 / Math.max(0.0001, rawDt)) * 0.08;
      this.update(dt, rawDt);
      this.render();
      this.input.endFrame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return this;
  }

  setupRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.info.autoReset = false;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.data.config.render.maxPixelRatio) * this.currentScale);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  bindInput() {
    this.input.onPause = () => {
      if (this.state === 'playing') this.pause();
    };
    this.input.onLockChange = (locked) => {
      if (locked) {
        this.hadLock = true;
      } else if (this.state === 'playing' && this.hadLock) {
        this.hadLock = false;
        this.pause();
      }
    };
    this.input.onFirstClick = () => {
      if (this.state === 'playing') this.input.requestLock();
    };
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    if (this.weapons) this.weapons.onResize(w / h);
  }

  applyRenderScale() {
    const cfg = this.data.config.render;
    const dpr = Math.min(window.devicePixelRatio || 1, cfg.maxPixelRatio);
    this.renderer.setPixelRatio(dpr * this.currentScale);
    this.resize();
  }

  applySettings(settings) {
    this.settings = settings;
    this.currentScale = settings.scale;
    this.applyRenderScale();
    this.audio.setVolume(settings.volume);
    this.hud.setFpsVisible(settings.fps);
    if (this.player) {
      this.player.sensitivity = settings.sensitivity;
      this.player.invertY = settings.invert;
      this.player.baseFov = settings.fov;
    }
    this.data.config.player.fov = settings.fov;
    this.data.config.render.adaptiveResolution = settings.adaptive;
  }

  loadLevel(id) {
    const data = this.data.levels.find((l) => l.id === id) || this.data.levels[0];
    if (this.level) this.level.dispose();
    if (this.enemies) this.enemies.reset();
    if (this.pickups) this.pickups.disposeItems();
    this.level = new Level(this.scene, data);
    this.scene.background = new THREE.Color(data.colors?.sky || '#04060c');
    this.scene.fog = new THREE.Fog(data.colors?.fog || '#060a14', data.fog?.near ?? 16, data.fog?.far ?? 72);
    this.player = new Player(this.camera, this.level, this.data.config, this.audio);
    this.player.sensitivity = this.settings.sensitivity;
    this.player.invertY = this.settings.invert;
    this.player.baseFov = this.settings.fov;
    this.player.onDamage = (amount, source) => {
      this.hud.flashDamage(amount);
      this.hud.damageDirection(source);
    };
    this.player.onDeath = () => this.onDeath();
    this.enemies = new EnemyManager(this);
    this.pickups = new PickupManager(this);
    this.currentLevelId = data.id;
    this.selectedLevelId = data.id;
    this.hud.setLevel(this.level);
    this.menuAngle = Math.random() * Math.PI * 2;
    this.menuRadius = Math.max(data.size.w, data.size.d) * 0.22;
    this.menuHeight = Math.max(4.2, Math.min(6.5, data.size.d * 0.12));
    if (this.ui) this.ui.updateMenuCard();
    if (this.state === 'menu') this.updateMenuCamera(0);
  }

  updateMenuCamera(dt) {
    this.menuAngle += dt * 0.045;
    const r = this.menuRadius || 16;
    const x = Math.sin(this.menuAngle) * r;
    const z = Math.cos(this.menuAngle) * r;
    this.camera.position.set(x, (this.menuHeight || 5) + Math.sin(this.menuAngle * 0.8) * 0.45, z);
    this.camera.lookAt(0, 2.4, 0);
    this.camera.fov = 60;
    this.camera.updateProjectionMatrix();
    if (this.menuLight) {
      this.menuLight.position.set(this.camera.position.x, this.camera.position.y + 1.2, this.camera.position.z);
      this.menuLight.intensity = 22;
    }
  }

  showMenu() {
    this.state = 'menu';
    this.input.exitLock();
    this.hadLock = false;
    this.audio.stopAmbient();
    this.hud.hide();
    this.hud.hideReload();
    this.hud.hideTip();
    if (this.enemies) this.enemies.reset();
    this.waves = null;
    this.updateMenuCamera(0);
  }

  startRun(levelId = this.selectedLevelId) {
    if (!this.data.levels.some((l) => l.id === levelId)) levelId = this.data.levels[0].id;
    if (levelId !== this.currentLevelId) this.loadLevel(levelId);
    this.state = 'playing';
    if (this.menuLight) this.menuLight.intensity = 0;
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.runTime = 0;
    this.stats = { shots: 0, hits: 0, kills: 0, damageDealt: 0, wavesCleared: 0 };
    this.currentScale = this.settings.scale;
    this.applyRenderScale();
    this.player.reset(this.level.data.playerStart);
    this.player.sensitivity = this.settings.sensitivity;
    this.player.invertY = this.settings.invert;
    this.player.baseFov = this.settings.fov;
    this.weapons.reset();
    this.enemies.reset();
    this.pickups.reset();
    this.hud.show();
    this.hud.setLevel(this.level);
    this.hud.hideReload();
    this.hud.hideTip();
    this.ui.hideScreens();
    this.ui.hidePause();
    this.waves = new WaveManager(this);
    this.waves.start();
    this.hud.setWave(1, this.data.waves.length);
    this.hud.setEnemies(0);
    this.tipIndex = 0;
    this.tipTimer = 0;
    this.hud.showTip(TIPS[0], 6);
    this.tipIndex = 1;
    this.hadLock = false;
    this.audio.ensure();
    this.audio.startAmbient();
    this.audio.duckAmbient(false);
    this.input.consumeMouse();
    this.input.requestLock();
    const fade = document.getElementById('fade');
    if (fade) {
      fade.classList.add('show');
      setTimeout(() => fade.classList.remove('show'), 160);
    }
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.exitLock();
    this.hadLock = false;
    this.audio.duckAmbient(true);
    this.input.consumeMouse();
    this.ui.showPause();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.ui.hidePause();
    this.audio.duckAmbient(false);
    this.input.consumeMouse();
    this.input.requestLock();
  }

  quitToMenu() {
    this.state = 'menu';
    this.input.exitLock();
    this.hadLock = false;
    this.audio.stopAmbient();
    this.ui.showMenu();
  }

  onDeath() {
    if (this.state !== 'playing') return;
    this.state = 'dying';
    this.deathTimer = 1.35;
    this.input.exitLock();
    this.hadLock = false;
    this.audio.gameOver();
    this.audio.duckAmbient(true);
    this.hud.showTip('', 0);
    this.hud.hideTip();
  }

  finishGameOver() {
    this.state = 'gameover';
    this.hud.hide();
    this.audio.stopAmbient();
    this.ui.showGameOver(this.getResultStats());
  }

  onVictory() {
    if (this.state !== 'playing') return;
    this.state = 'victory';
    this.input.exitLock();
    this.hadLock = false;
    this.audio.victory();
    this.audio.stopAmbient();
    this.hud.hide();
    this.ui.showVictory(this.getResultStats());
  }

  getResultStats() {
    return {
      score: this.score,
      kills: this.stats.kills,
      accuracy: this.stats.shots > 0 ? Math.round((this.stats.hits / this.stats.shots) * 100) : 0,
      wave: this.waves ? Math.min(this.waves.index + 1, this.data.waves.length) : 1,
      wavesCleared: this.stats.wavesCleared,
      time: this.runTime,
    };
  }

  get waveNumber() {
    return this.waves ? Math.min(this.waves.index + 1, this.data.waves.length) : 1;
  }

  addScore(amount) {
    this.score += amount;
  }

  onEnemyKilled(enemy) {
    const cfg = this.data.config.combo;
    const gained = Math.round(enemy.def.score * this.combo);
    this.score += gained;
    this.stats.kills += 1;
    this.comboTimer = cfg.window;
    this.hud.popup(`+${gained}`, enemy.center, 'score');
    this.combo = Math.min(cfg.max, this.combo + 1);
    if (this.pickups && Math.random() < (enemy.def.dropChance || 0)) {
      this.pickups.dropAt(enemy.group.position);
    }
  }

  update(dt, rawDt) {
    this.time += dt;
    if (this.state === 'playing') {
      this.runTime += dt;
      this.player.update(dt, this.input);
      this.weapons.update(dt, this.input);
      this.enemies.update(dt, this.time);
      this.pickups.update(dt, this.time);
      this.waves.update(dt);
      this.level.update(dt, this.time);
      this.effects.update(dt);
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          this.combo = 1;
          this.comboTimer = 0;
        }
      }
      this.tipTimer += dt;
      if (this.tipTimer > 8 && this.tipIndex < TIPS.length) {
        this.tipTimer = 0;
        this.hud.showTip(TIPS[this.tipIndex], 6);
        this.tipIndex += 1;
      }
      this.hud.update(dt, this.time);
      this.adaptiveResolution(dt);
    } else if (this.state === 'dying') {
      this.deathTimer -= dt;
      this.level.update(dt, this.time);
      this.effects.update(dt);
      const t = clamp(1 - this.deathTimer / 1.35, 0, 1);
      this.camera.position.set(
        this.player.pos.x,
        lerp(this.player.pos.y + this.player.config.eyeHeight, this.player.pos.y + 0.45, t),
        this.player.pos.z
      );
      this.camera.rotation.set(lerp(0, -0.25, t), this.player.yaw, lerp(0, 0.55, t), 'YXZ');
      this.hud.update(dt, this.time);
      if (this.deathTimer <= 0) this.finishGameOver();
    } else if (this.state === 'menu') {
      this.level.update(dt, this.time);
      this.effects.update(dt);
      this.updateMenuCamera(dt);
    } else if (this.state === 'paused') {
      // 完全停止（描画のみ）
    } else if (this.state === 'gameover' || this.state === 'victory') {
      this.level.update(dt, this.time);
      this.effects.update(dt);
    }
  }

  adaptiveResolution(dt) {
    if (!this.settings.adaptive || this.state !== 'playing') return;
    const cfg = this.data.config.render;
    this.adaptiveTimer += dt;
    if (this.adaptiveTimer < 2.5) return;
    this.adaptiveTimer = 0;
    const target = cfg.targetFps;
    if (this.fps < target - 8 && this.currentScale > cfg.minRenderScale + 0.001) {
      this.currentScale = Math.max(cfg.minRenderScale, this.currentScale - 0.05);
      this.applyRenderScale();
    } else if (this.fps > target + 1 && this.currentScale < Math.min(cfg.maxRenderScale, this.settings.scale) - 0.001) {
      this.currentScale = Math.min(cfg.maxRenderScale, this.currentScale + 0.05);
      this.applyRenderScale();
    }
  }

  render() {
    this.renderer.info.reset();
    if (this.state === 'menu') {
      this.renderer.render(this.scene, this.camera);
      this.renderInfo = { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles };
      return;
    }
    this.renderer.render(this.scene, this.camera);
    if (this.state === 'playing' || this.state === 'paused') {
      this.renderer.autoClear = false;
      this.weapons.render(this.renderer);
      this.renderer.autoClear = true;
    }
    this.renderInfo = { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles };
  }

  debugApi() {
    const self = this;
    return {
      game: self,
      startRun: (id) => self.startRun(id || self.selectedLevelId),
      spawnAt: (type, x, z) => self.enemies.spawn(type, { x, z }),
      spawn: (type) => self.enemies.spawn(type, self.enemies.pickSpawnPoint()),
      look: (yaw, pitch) => self.player.setLook(yaw, pitch),
      aimAt: (x, y, z) => {
        const dx = x - self.player.pos.x;
        const dz = z - self.player.pos.z;
        const horizontal = Math.hypot(dx, dz);
        const yaw = Math.atan2(-dx, -dz);
        const pitch = Math.atan2(y - (self.player.pos.y + self.player.config.eyeHeight), horizontal);
        self.player.setLook(yaw, pitch);
      },
      fire: () => self.weapons.debugFire(),
      damage: (n) => self.player.takeDamage(n, null),
      killAll: () => self.enemies.enemies.slice().forEach((e) => e.die()),
      state: () => ({
        state: self.state,
        score: self.score,
        health: self.player?.health,
        shield: self.player?.shield,
        ammo: self.weapons?.state?.mag,
        wave: self.waves?.index + 1,
        enemies: self.enemies?.aliveCount,
        combo: self.combo,
        pos: self.player ? { x: self.player.pos.x, y: self.player.pos.y, z: self.player.pos.z } : null,
      }),
      info: () => ({
        fps: self.fps,
        calls: self.renderInfo.calls,
        triangles: self.renderInfo.triangles,
        scale: self.currentScale,
        state: self.state,
      }),
      setSettings: (s) => self.applySettings({ ...self.settings, ...s }),
      setScale: (scale) => {
        self.settings.scale = scale;
        self.settings.adaptive = false;
        self.currentScale = scale;
        self.applyRenderScale();
      },
    };
  }
}

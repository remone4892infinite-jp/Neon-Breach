// ウェーブ進行：敵の出現、残り数、クリア判定
import { shuffle } from './utils.js';

export class WaveManager {
  constructor(game) {
    this.game = game;
    this.waves = game.data.waves;
    this.index = 0;
    this.state = 'idle';
    this.timer = 0;
    this.queue = [];
    this.spawnTimer = 0;
    this.spawnInterval = 0.9;
    this.maxAlive = 6;
    this.wave = null;
  }

  start() {
    this.index = 0;
    this.state = 'countdown';
    this.timer = this.game.data.config.waves.firstWaveDelay;
    this.game.hud.setWave(1, this.waves.length);
    this.game.hud.setEnemies(0);
    this.game.hud.showBanner('MISSION START', 'ウェーブ防衛', '敵の接近を確認', 2.4);
  }

  update(dt) {
    if (this.state === 'countdown') {
      this.timer -= dt;
      this.game.hud.setIntermission(Math.max(0, this.timer));
      if (this.timer <= 0) this.beginWave();
    } else if (this.state === 'active') {
      this.spawnTimer -= dt;
      const alive = this.game.enemies.aliveCount;
      if (this.queue.length > 0 && alive < this.maxAlive && this.spawnTimer <= 0) {
        const type = this.queue.shift();
        const pos = this.game.enemies.pickSpawnPoint();
        this.game.enemies.spawn(type, pos);
        this.spawnTimer = this.spawnInterval;
      }
      this.game.hud.setEnemies(this.queue.length + this.game.enemies.aliveCount);
      if (this.queue.length === 0 && this.game.enemies.aliveCount === 0) {
        this.waveCleared();
      }
    } else if (this.state === 'intermission') {
      this.timer -= dt;
      this.game.hud.setIntermission(Math.max(0, this.timer));
      if (this.timer <= 0) {
        this.index += 1;
        if (this.index >= this.waves.length) {
          this.state = 'done';
          return;
        }
        this.beginCountdown();
      }
    } else if (this.state === 'victory') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.state = 'done';
        this.game.onVictory();
      }
    }
  }

  beginCountdown() {
    this.state = 'countdown';
    this.timer = 3;
    this.game.hud.setWave(this.index + 1, this.waves.length);
    this.game.hud.showBanner(
      `WAVE ${String(this.index + 1).padStart(2, '0')}`,
      this.waves[this.index].name,
      'まもなく敵が出現します',
      2.0
    );
    this.game.hud.setEnemies(0);
  }

  beginWave() {
    this.state = 'active';
    this.wave = this.waves[this.index];
    this.queue = [];
    this.wave.groups.forEach((g) => {
      for (let i = 0; i < g.count; i++) this.queue.push(g.enemy);
    });
    this.queue = shuffle(this.queue);
    this.spawnInterval = this.wave.spawnInterval || 0.8;
    this.maxAlive = this.wave.maxAlive || 6;
    this.spawnTimer = 0;
    this.game.hud.showBanner(
      `WAVE ${String(this.index + 1).padStart(2, '0')}`,
      this.wave.name,
      `${this.queue.length} 体の敵性反応`,
      2.2
    );
    this.game.hud.setWave(this.index + 1, this.waves.length);
    this.game.hud.setEnemies(this.queue.length);
    this.game.hud.setIntermission(0);
    this.game.audio.waveStart();
  }

  waveCleared() {
    const bonus = this.game.data.config.waves.scorePerWave * (this.index + 1);
    this.game.addScore(bonus);
    this.game.stats.wavesCleared += 1;
    this.game.player.heal(this.game.data.config.waves.waveClearHeal);
    this.game.pickups.reset();
    this.game.hud.showBanner('WAVE CLEAR', `ボーナス +${bonus}`, '補給物資が再展開されました', 2.4);
    this.game.audio.waveClear();
    if (this.index + 1 >= this.waves.length) {
      this.state = 'victory';
      this.timer = 2.4;
      this.game.hud.setIntermission(0);
    } else {
      this.state = 'intermission';
      this.timer = this.game.data.config.waves.intermission;
      this.game.hud.setIntermission(this.timer);
    }
  }

  get remaining() {
    return this.queue.length + this.game.enemies.aliveCount;
  }
}

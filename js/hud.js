// HUD：体力・弾薬・スコア・ミニマップ・各種通知
import * as THREE from 'three';
import { clamp, formatTime } from './utils.js';

const $ = (id) => document.getElementById(id);

export class HUD {
  constructor(game) {
    this.game = game;
    this.root = $('hud');
    this.scoreEl = $('score');
    this.comboEl = $('combo');
    this.waveLabel = $('wave-label');
    this.waveTotal = $('wave-total');
    this.enemiesEl = $('enemies-left');
    this.hpNum = $('hp-num');
    this.hpFill = $('hp-fill');
    this.shieldNum = $('shield-num');
    this.shieldFill = $('shield-fill');
    this.healthBar = document.querySelector('.health-bar');
    this.weaponName = $('weapon-name');
    this.weaponType = $('weapon-type');
    this.ammoMag = $('ammo-mag');
    this.ammoReserve = $('ammo-reserve');
    this.slotsEl = $('weapon-slots');
    this.crosshair = $('crosshair');
    this.hitmarkerEl = $('hitmarker');
    this.damageDir = $('damage-dir');
    this.reloadWrap = $('reload-wrap');
    this.reloadFill = $('reload-fill');
    this.banner = $('wave-banner');
    this.bannerKicker = $('wb-kicker');
    this.bannerTitle = $('wb-title');
    this.bannerSub = $('wb-sub');
    this.intermissionEl = $('intermission');
    this.intermissionTime = $('intermission-time');
    this.tipsEl = $('tips');
    this.popupsEl = $('popups');
    this.lowhpEl = $('lowhp');
    this.damageFlash = $('damage-flash');
    this.hintEl = $('hint');
    this.fpsEl = $('fps');
    this.minimap = $('minimap');
    this.minimapLabel = $('minimap-label');
    this.mmCtx = this.minimap.getContext('2d');
    this.bannerTimer = null;
    this.tipTimer = null;
    this.damageTimer = null;
    this.popups = [];
    this.cache = {};
    this.slotCount = -1;
    this.minimapAccum = 0;
    this.fpsVisible = false;
    this.lastLevelId = null;
  }

  show() {
    this.root.classList.remove('hidden');
    this.root.setAttribute('aria-hidden', 'false');
  }

  hide() {
    this.root.classList.add('hidden');
    this.root.setAttribute('aria-hidden', 'true');
    this.clearPopups();
  }

  setText(el, value) {
    if (el.textContent !== value) el.textContent = value;
  }

  setLevel(level) {
    this.level = level;
    this.minimapLabel.textContent = level.code || level.data?.code || 'STAGE';
    this.lastLevelId = level.id;
    this.drawMinimap(0);
  }

  setWave(current, total) {
    this.setText(this.waveLabel, `WAVE ${String(current).padStart(2, '0')}`);
    this.setText(this.waveTotal, `/ ${String(total).padStart(2, '0')}`);
  }

  setEnemies(count) {
    this.setText(this.enemiesEl, count > 0 ? `敵性反応 ${count}` : '敵性反応 0');
    this.enemiesEl.style.color = '';
  }

  buildSlots(defs) {
    this.slotsEl.innerHTML = '';
    defs.forEach((def, i) => {
      const div = document.createElement('div');
      div.className = 'weapon-slot';
      div.innerHTML = `<span>${i + 1}</span>${def.shortName || def.name}`;
      this.slotsEl.appendChild(div);
    });
    this.slotCount = defs.length;
  }

  updateWeapon(def, state, index, count) {
    if (this.slotCount !== count) this.buildSlots(this.game.data.weapons);
    this.setText(this.weaponName, def.name);
    this.setText(this.weaponType, def.type || '');
    this.setText(this.ammoMag, String(state.mag));
    this.setText(this.ammoReserve, state.reserve === -1 ? '∞' : String(state.reserve));
    this.ammoMag.classList.toggle('empty', state.mag === 0);
    const slots = this.slotsEl.children;
    for (let i = 0; i < slots.length; i++) {
      slots[i].classList.toggle('active', i === index);
    }
  }

  showReload(duration) {
    this.reloadWrap.classList.remove('hidden');
    this.reloadFill.style.width = '0%';
  }

  updateReload(progress) {
    this.reloadFill.style.width = `${clamp(progress, 0, 1) * 100}%`;
  }

  hideReload() {
    this.reloadWrap.classList.add('hidden');
  }

  showBanner(kicker, title, sub, duration = 2.2) {
    this.bannerKicker.textContent = kicker;
    this.bannerTitle.textContent = title;
    this.bannerSub.textContent = sub;
    this.banner.classList.remove('hidden');
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.banner.classList.add('hidden'), duration * 1000);
  }

  setIntermission(seconds) {
    if (seconds > 0.05) {
      this.intermissionEl.classList.remove('hidden');
      this.setText(this.intermissionTime, String(Math.ceil(seconds)));
    } else {
      this.intermissionEl.classList.add('hidden');
    }
  }

  showTip(html, duration = 5) {
    this.tipsEl.innerHTML = html;
    this.tipsEl.classList.remove('hidden');
    if (this.tipTimer) clearTimeout(this.tipTimer);
    if (duration > 0) {
      this.tipTimer = setTimeout(() => this.tipsEl.classList.add('hidden'), duration * 1000);
    }
  }

  hideTip() {
    this.tipsEl.classList.add('hidden');
  }

  hitmarker(critical = false) {
    this.hitmarkerEl.classList.remove('show', 'crit');
    void this.hitmarkerEl.offsetWidth;
    this.hitmarkerEl.classList.add('show');
    if (critical) this.hitmarkerEl.classList.add('crit');
  }

  flashDamage(amount) {
    this.damageFlash.style.transition = 'none';
    this.damageFlash.style.opacity = String(clamp(0.25 + amount / 90, 0.2, 0.85));
    void this.damageFlash.offsetWidth;
    this.damageFlash.style.transition = 'opacity 0.45s ease-out';
    this.damageFlash.style.opacity = '0';
  }

  damageDirection(sourcePos) {
    if (!sourcePos) return;
    const player = this.game.player;
    const dx = sourcePos.x - player.pos.x;
    const dz = sourcePos.z - player.pos.z;
    const worldAngle = Math.atan2(dx, -dz);
    const screenAngle = worldAngle + player.yaw;
    this.damageDir.style.transform = `rotate(${(screenAngle * 180) / Math.PI}deg)`;
    this.damageDir.classList.add('show');
    if (this.damageTimer) clearTimeout(this.damageTimer);
    this.damageTimer = setTimeout(() => this.damageDir.classList.remove('show'), 850);
  }

  popup(text, worldPos, cls = '') {
    const el = document.createElement('div');
    el.className = `popup ${cls}`;
    el.textContent = text;
    this.popupsEl.appendChild(el);
    const entry = { el, world: worldPos.clone(), life: 1.0 };
    this.popups.push(entry);
    if (this.popups.length > 14) {
      const old = this.popups.shift();
      old.el.remove();
    }
  }

  clearPopups() {
    this.popups.forEach((p) => p.el.remove());
    this.popups = [];
  }

  update(dt, elapsed) {
    const game = this.game;
    const player = game.player;
    if (!player) return;

    const hpRatio = clamp(player.health / player.maxHealth, 0, 1);
    const shRatio = clamp(player.shield / player.maxShield, 0, 1);
    this.hpFill.style.transform = `scaleX(${hpRatio})`;
    this.shieldFill.style.transform = `scaleX(${shRatio})`;
    this.setText(this.hpNum, String(Math.ceil(player.health)));
    this.setText(this.shieldNum, String(Math.ceil(player.shield)));
    this.healthBar.classList.toggle('low', player.health <= 35);

    this.setText(this.scoreEl, game.score.toLocaleString('ja-JP'));
    const combo = game.combo;
    if (combo > 1) {
      this.comboEl.classList.remove('hidden');
      this.setText(this.comboEl, `×${combo}`);
      this.comboEl.classList.toggle('decay', game.comboTimer < 1);
    } else {
      this.comboEl.classList.add('hidden');
    }

    const weapon = game.weapons;
    if (weapon) {
      const spread = weapon.getSpread();
      const px = clamp(6 + spread * 430 + player.moveSpeed * 0.7 + Math.abs(player.recoilPitch) * 180, 5, 48);
      this.crosshair.style.setProperty('--spread', `${px.toFixed(1)}px`);
    }

    this.lowhpEl.style.opacity = player.health <= 35 ? String(0.45 + 0.25 * Math.sin(elapsed * 6)) : '0';
    this.hintEl.classList.toggle('hidden', !(game.state === 'playing' && game.input && !game.input.locked));

    if (this.fpsVisible) {
      this.setText(this.fpsEl, `${Math.round(game.fps)} FPS`);
    }

    this.minimapAccum += dt;
    if (this.minimapAccum > 0.05) {
      this.minimapAccum = 0;
      this.drawMinimap(elapsed);
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    const v = new THREE.Vector3();
    this.popups.forEach((p) => {
      v.copy(p.world).project(game.camera);
      if (v.z > 1) {
        p.el.style.display = 'none';
        return;
      }
      p.el.style.display = '';
      p.el.style.left = `${(v.x * 0.5 + 0.5) * width}px`;
      p.el.style.top = `${(-v.y * 0.5 + 0.5) * height}px`;
    });
  }

  setFpsVisible(visible) {
    this.fpsVisible = visible;
    this.fpsEl.classList.toggle('hidden', !visible);
  }

  drawMinimap(elapsed) {
    if (!this.level) return;
    const ctx = this.mmCtx;
    const size = this.minimap.width;
    const level = this.level;
    const w = level.data.size.w;
    const d = level.data.size.d;
    const scale = (size - 20) / Math.max(w, d);
    const cx = size / 2;
    const cy = size / 2;
    ctx.clearRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(4, 12, 20, 0.75)';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(34, 224, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const p = (i / 4) * size;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(90, 140, 180, 0.34)';
    level.colliders.forEach((c) => {
      if (c.maxY < 0.5) return;
      const x = cx + c.minX * scale;
      const y = cy + c.minZ * scale;
      const rw = (c.maxX - c.minX) * scale;
      const rh = (c.maxZ - c.minZ) * scale;
      ctx.fillRect(x, y, Math.max(1, rw), Math.max(1, rh));
    });

    // 視界の扇形
    const player = this.game.player;
    if (player) {
      const px = cx + player.pos.x * scale;
      const py = cy + player.pos.z * scale;
      const angle = Math.atan2(-Math.sin(player.yaw), -Math.cos(player.yaw));
      const spread = Math.PI / 5;
      ctx.fillStyle = 'rgba(34, 224, 255, 0.1)';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, 34, angle - spread, angle + spread);
      ctx.closePath();
      ctx.fill();
    }

    if (this.game.pickups) {
      this.game.pickups.items.forEach((item) => {
        if (!item.active) return;
        const colors = { health: '#35ff9e', shield: '#35c9ff', ammo: '#ffb020' };
        ctx.fillStyle = colors[item.type] || '#ffffff';
        const x = cx + item.x * scale;
        const y = cy + item.z * scale;
        ctx.fillRect(x - 2, y - 2, 4, 4);
      });
    }

    if (this.game.enemies) {
      this.game.enemies.enemies.forEach((e) => {
        if (e.dead) return;
        ctx.fillStyle = '#ff3b5c';
        ctx.beginPath();
        ctx.arc(cx + e.group.position.x * scale, cy + e.group.position.z * scale, 2.6, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    if (player) {
      ctx.save();
      ctx.translate(cx + player.pos.x * scale, cy + player.pos.z * scale);
      ctx.rotate(-player.yaw);
      ctx.fillStyle = '#22e0ff';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(-4, 5);
      ctx.lineTo(4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }
}

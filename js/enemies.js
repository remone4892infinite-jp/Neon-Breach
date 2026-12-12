// 敵のモデル、AI、攻撃、投射物、ヘルスバー
import * as THREE from 'three';
import { getEnemyById } from './data.js';
import { clamp, dampAngle, easeOutCubic, rand, shuffle } from './utils.js';

const GEO = {
  droneCore: new THREE.OctahedronGeometry(0.46, 0),
  droneRing: new THREE.TorusGeometry(0.58, 0.035, 5, 18),
  eye: new THREE.SphereGeometry(0.11, 8, 6),
  fin: new THREE.BoxGeometry(0.06, 0.46, 0.16),
  sentryCore: new THREE.SphereGeometry(0.4, 12, 8),
  sentryRing: new THREE.TorusGeometry(0.7, 0.045, 5, 22),
  bruteBody: new THREE.BoxGeometry(1.1, 0.9, 0.85),
  bruteLeg: new THREE.BoxGeometry(0.3, 0.5, 0.4),
  bruteShoulder: new THREE.BoxGeometry(0.4, 0.45, 0.5),
  bruteEye: new THREE.BoxGeometry(0.55, 0.1, 0.06),
  bruteHead: new THREE.BoxGeometry(0.5, 0.3, 0.45),
  barBg: new THREE.PlaneGeometry(0.9, 0.1),
  barFill: new THREE.PlaneGeometry(0.86, 0.055),
  projectile: new THREE.SphereGeometry(0.16, 8, 6),
};

const BAR_BG_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false });

export class Enemy {
  constructor(manager, def, position) {
    this.manager = manager;
    this.game = manager.game;
    this.def = def;
    this.group = new THREE.Group();
    this.group.position.set(position.x, 0, position.z);
    this.group.rotation.y = rand(0, Math.PI * 2);
    this.health = def.health;
    this.maxHealth = def.health;
    this.radius = def.radius;
    this.height = def.height;
    this.hover = def.hover || 0;
    this.speed = def.speed;
    this.dead = false;
    this.spawnTimer = 0.7;
    this.cooldown = rand(0.5, 1.4);
    this.windup = 0;
    this.flash = 0;
    this.bobPhase = rand(0, 10);
    this.stuck = 0;
    this.avoidTimer = 0;
    this.avoidSign = 1;
    this.rings = [];
    this.meshes = [];
    this.baseColor = new THREE.Color(def.color);
    this.modelScale = def.shape === 'brute' ? 1.0 : 1.3;
    this.baseEmissive = this.baseColor.clone().multiplyScalar(0.14);
    this.bodyMat = new THREE.MeshLambertMaterial({ color: this.baseColor, emissive: this.baseEmissive });
    this.accentMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(def.accent || '#ffffff'), toneMapped: false });
    this.baseAccent = new THREE.Color(def.accent || '#ffffff');
    this.buildModel();
    this.buildHealthBar();
  }

  buildModel() {
    const shape = this.def.shape;
    const h = this.hover;
    if (shape === 'sentry') {
      const core = new THREE.Mesh(GEO.sentryCore, this.bodyMat);
      core.position.y = h;
      this.group.add(core);
      this.meshes.push(core);
      const ring = new THREE.Mesh(GEO.sentryRing, this.accentMat);
      ring.position.y = h;
      ring.rotation.x = Math.PI / 2;
      this.group.add(ring);
      this.rings.push(ring);
      const ring2 = new THREE.Mesh(GEO.sentryRing, this.accentMat);
      ring2.position.y = h;
      ring2.rotation.y = Math.PI / 2;
      ring2.rotation.x = 0.35;
      this.group.add(ring2);
      this.rings.push(ring2);
      const eye = new THREE.Mesh(GEO.eye, this.accentMat);
      eye.position.set(0, h, 0.38);
      eye.scale.setScalar(1.3);
      this.group.add(eye);
      this.meshes.push(eye);
    } else if (shape === 'brute') {
      [-0.32, 0.32].forEach((x) => {
        const leg = new THREE.Mesh(GEO.bruteLeg, this.bodyMat);
        leg.position.set(x, 0.25, 0);
        this.group.add(leg);
        this.meshes.push(leg);
      });
      const body = new THREE.Mesh(GEO.bruteBody, this.bodyMat);
      body.position.y = 1.0;
      this.group.add(body);
      this.meshes.push(body);
      [-0.72, 0.72].forEach((x) => {
        const shoulder = new THREE.Mesh(GEO.bruteShoulder, this.bodyMat);
        shoulder.position.set(x, 1.18, 0);
        this.group.add(shoulder);
        this.meshes.push(shoulder);
      });
      const head = new THREE.Mesh(GEO.bruteHead, this.bodyMat);
      head.position.y = 1.62;
      this.group.add(head);
      this.meshes.push(head);
      const eye = new THREE.Mesh(GEO.bruteEye, this.accentMat);
      eye.position.set(0, 1.18, 0.45);
      this.group.add(eye);
      this.meshes.push(eye);
    } else {
      const core = new THREE.Mesh(GEO.droneCore, this.bodyMat);
      core.position.y = h;
      this.group.add(core);
      this.meshes.push(core);
      const ring = new THREE.Mesh(GEO.droneRing, this.accentMat);
      ring.position.y = h;
      ring.rotation.x = Math.PI / 2;
      this.group.add(ring);
      this.rings.push(ring);
      const eye = new THREE.Mesh(GEO.eye, this.accentMat);
      eye.position.set(0, h, 0.42);
      this.group.add(eye);
      this.meshes.push(eye);
      [-0.55, 0.55].forEach((x) => {
        const fin = new THREE.Mesh(GEO.fin, this.bodyMat);
        fin.position.set(x, h, -0.08);
        fin.rotation.z = x > 0 ? -0.25 : 0.25;
        this.group.add(fin);
        this.meshes.push(fin);
      });
    }
    this.meshes.forEach((m) => {
      m.userData.enemy = this;
    });
    this.group.scale.setScalar(this.modelScale * 0.15);
  }

  buildHealthBar() {
    this.barGroup = new THREE.Group();
    this.barBg = new THREE.Mesh(GEO.barBg, BAR_BG_MAT);
    this.barFillMat = new THREE.MeshBasicMaterial({ color: this.baseColor, toneMapped: false, depthWrite: false });
    this.barFill = new THREE.Mesh(GEO.barFill, this.barFillMat);
    this.barFill.position.z = 0.001;
    this.barGroup.add(this.barBg);
    this.barGroup.add(this.barFill);
    this.barGroup.visible = false;
    this.barY = this.def.shape === 'brute' ? 2.25 : this.hover + 0.85;
  }

  get center() {
    // Floating enemies (sentry/scout) are hit around their hover core, not the
    // midpoint of an imaginary standing body. This keeps debug aim, explosion
    // placement, and critical-hit checks aligned with what the player sees.
    const aimHeight = Math.max(this.height * 0.55, this.hover);
    return new THREE.Vector3(this.group.position.x, this.group.position.y + aimHeight, this.group.position.z);
  }

  eyePosition() {
    const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(this.group.quaternion);
    return new THREE.Vector3(
      this.group.position.x + dir.x * 0.4,
      this.group.position.y + this.hover + 0.05,
      this.group.position.z + dir.z * 0.4
    );
  }

  update(dt, elapsed) {
    if (this.dead) return;
    if (this.spawnTimer > 0) {
      this.spawnTimer -= dt;
      const k = clamp(1 - this.spawnTimer / 0.7, 0, 1);
      this.group.scale.setScalar(this.modelScale * (0.15 + easeOutCubic(k) * 0.85));
      if (this.spawnTimer <= 0) this.group.scale.setScalar(this.modelScale);
      this.updateBar();
      return;
    }
    if (this.flash > 0) {
      this.flash -= dt;
      this.bodyMat.emissive.setRGB(1.4, 1.4, 1.4);
    } else {
      this.bodyMat.emissive.copy(this.baseEmissive);
    }
    this.cooldown -= dt;
    this.avoidTimer = Math.max(0, this.avoidTimer - dt);

    const player = this.game.player;
    const dx = player.pos.x - this.group.position.x;
    const dz = player.pos.z - this.group.position.z;
    const dist = Math.hypot(dx, dz);
    const toPlayer = Math.atan2(dx, dz);
    this.group.rotation.y = dampAngle(this.group.rotation.y, toPlayer, 7, dt);

    if (this.windup > 0) {
      this.windup -= dt;
      const k = clamp(1 - this.windup / this.def.attackWindup, 0, 1);
      const pulse = this.modelScale * (1 + Math.sin(k * Math.PI) * 0.14);
      this.group.scale.setScalar(pulse);
      this.accentMat.color.setRGB(1.6, 1.6, 1.6);
      if (this.windup <= 0) {
        this.executeAttack(dist);
        this.group.scale.setScalar(this.modelScale);
        this.accentMat.color.copy(this.baseAccent);
        this.cooldown = this.def.attackCooldown;
      }
    } else {
      this.accentMat.color.copy(this.baseAccent);
      this.think(dt, elapsed, dist, dx, dz, player);
    }

    if (this.def.shape !== 'brute') {
      this.group.position.y = Math.sin(elapsed * 2 + this.bobPhase) * 0.07;
    }
    this.rings.forEach((ring, i) => {
      ring.rotation.z += dt * (i % 2 === 0 ? 1.8 : -1.4);
    });
    this.updateBar();
  }

  think(dt, elapsed, dist, dx, dz, player) {
    const def = this.def;
    const behavior = def.behavior;
    let mx = 0;
    let mz = 0;
    if (behavior === 'turret') {
      const los = this.game.level.lineOfSight(this.eyePosition(), new THREE.Vector3(player.pos.x, player.pos.y + 1.1, player.pos.z));
      if (dist < (def.preferMin || 9)) {
        mx = -dx / dist;
        mz = -dz / dist;
      } else if (dist > (def.preferMax || 18)) {
        mx = dx / dist;
        mz = dz / dist;
      } else {
        const side = Math.sin(elapsed * 0.8 + this.bobPhase) > 0 ? 1 : -1;
        mx = (-dz / dist) * side * 0.5;
        mz = (dx / dist) * side * 0.5;
      }
      if (los && dist < def.attackRange && this.cooldown <= 0) {
        this.windup = def.attackWindup;
      }
    } else if (behavior === 'brute') {
      if (dist > def.attackRange * 0.8) {
        mx = dx / dist;
        mz = dz / dist;
      } else if (this.cooldown <= 0) {
        this.windup = def.attackWindup;
      }
    } else {
      if (dist > def.attackRange * 0.85) {
        mx = dx / dist;
        mz = dz / dist;
      } else if (dist > 0.01) {
        const side = Math.sin(elapsed * 1.6 + this.bobPhase) > 0 ? 1 : -1;
        mx = (-dz / dist) * side * 0.8;
        mz = (dx / dist) * side * 0.8;
      }
      if (dist < def.attackRange && this.cooldown <= 0) {
        this.windup = def.attackWindup;
      }
    }
    const speed = this.speed;
    this.move(mx * speed * dt, mz * speed * dt);
    this.separateFromPlayer(player);
  }

  executeAttack(dist) {
    const def = this.def;
    const player = this.game.player;
    if (def.behavior === 'turret') {
      const origin = this.eyePosition();
      const target = new THREE.Vector3(player.pos.x, player.pos.y + 1.1, player.pos.z);
      this.manager.fireProjectile(origin, target, def);
    } else if (def.behavior === 'brute') {
      this.game.effects.portal(this.group.position, def.color);
      this.game.effects.spawnBurst(new THREE.Vector3(this.group.position.x, 0.3, this.group.position.z), 18, def.color, {
        speed: 3.5, life: 0.5, gravity: 6, upward: 0.4,
      });
      if (dist < def.attackRange + 0.9) {
        player.takeDamage(def.attackDamage, this.group.position);
      }
      if (dist < 6) player.addShake(0.12);
      this.game.audio.land();
    } else {
      if (dist < def.attackRange + 0.7) {
        player.takeDamage(def.attackDamage, this.group.position);
      }
      this.game.effects.impact(this.eyePosition(), def.color, 4);
    }
  }

  move(dx, dz) {
    if (this.avoidTimer > 0) {
      const cos = Math.cos(this.avoidSign * Math.PI * 0.5);
      const sin = Math.sin(this.avoidSign * Math.PI * 0.5);
      const rx = dx * cos - dz * sin;
      const rz = dx * sin + dz * cos;
      dx = rx;
      dz = rz;
    }
    const beforeX = this.group.position.x;
    const beforeZ = this.group.position.z;
    const res = this.game.level.moveCircle(this.group.position, dx, dz, this.radius, 0, this.height, 0);
    this.group.position.x = res.x;
    this.group.position.z = res.z;
    const moved = Math.hypot(res.x - beforeX, res.z - beforeZ);
    const wanted = Math.hypot(dx, dz);
    if (wanted > 0.004 && moved < wanted * 0.35) {
      this.stuck += 1;
      if (this.stuck > 6) {
        this.avoidTimer = 0.6;
        this.avoidSign = Math.random() < 0.5 ? 1 : -1;
        this.stuck = 0;
      }
    } else {
      this.stuck = 0;
    }
    // 他の敵との重なりを解消
    for (const other of this.manager.enemies) {
      if (other === this || other.dead) continue;
      const ox = this.group.position.x - other.group.position.x;
      const oz = this.group.position.z - other.group.position.z;
      const minDist = this.radius + other.radius + 0.1;
      const d2 = ox * ox + oz * oz;
      if (d2 < minDist * minDist && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = (minDist - d) * 0.5;
        this.group.position.x += (ox / d) * push;
        this.group.position.z += (oz / d) * push;
      }
    }
  }

  separateFromPlayer(player) {
    const dx = this.group.position.x - player.pos.x;
    const dz = this.group.position.z - player.pos.z;
    const minDist = this.radius + player.config.radius + 0.05;
    const d2 = dx * dx + dz * dz;
    if (d2 < minDist * minDist && d2 > 1e-6) {
      const d = Math.sqrt(d2);
      this.group.position.x = player.pos.x + (dx / d) * minDist;
      this.group.position.z = player.pos.z + (dz / d) * minDist;
    }
  }

  updateBar() {
    if (this.spawnTimer > 0) {
      this.barGroup.visible = false;
      return;
    }
    this.barGroup.visible = this.health < this.maxHealth;
    if (!this.barGroup.visible) return;
    this.barGroup.position.set(this.group.position.x, this.group.position.y + this.barY, this.group.position.z);
    this.barGroup.quaternion.copy(this.game.camera.quaternion);
    const ratio = clamp(this.health / this.maxHealth, 0, 1);
    this.barFill.scale.x = Math.max(0.001, ratio);
    this.barFill.position.x = -0.43 * (1 - ratio);
  }

  takeDamage(amount, critical = false, hitDirection = null) {
    if (this.dead || this.spawnTimer > 0) return;
    this.health -= amount;
    this.flash = 0.1;
    this.game.stats.damageDealt += amount;
    if (hitDirection) {
      this.move(hitDirection.x * 0.05, hitDirection.z * 0.05);
    }
    if (this.health <= 0) this.die();
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.health = 0;
    this.game.effects.explosion(this.center, this.def.color);
    this.game.audio.kill();
    this.manager.removeEnemy(this);
    this.game.onEnemyKilled(this);
  }

  dispose() {
    this.group.removeFromParent();
    this.barGroup.removeFromParent();
    this.barFillMat.dispose();
    this.bodyMat.dispose();
    this.accentMat.dispose();
  }
}

export class EnemyManager {
  constructor(game) {
    this.game = game;
    this.enemies = [];
    this.projectiles = [];
    this.initProjectiles();
  }

  initProjectiles() {
    for (let i = 0; i < 24; i++) {
      const group = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      const sphere = new THREE.Mesh(GEO.projectile, mat);
      group.add(sphere);
      const spriteMat = new THREE.SpriteMaterial({
        map: this.game.effects.glowTexture,
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.setScalar(0.9);
      group.add(sprite);
      group.visible = false;
      this.game.scene.add(group);
      this.projectiles.push({ group, sphere, sprite, mat, spriteMat, active: false, vel: new THREE.Vector3(), life: 0, damage: 0, color: '#ffffff' });
    }
    this.projectileIndex = 0;
  }

  reset() {
    this.enemies.slice().forEach((e) => e.dispose());
    this.enemies = [];
    this.projectiles.forEach((p) => {
      p.active = false;
      p.group.visible = false;
    });
  }

  spawn(defId, position) {
    const def = getEnemyById(defId);
    if (!def) return null;
    const enemy = new Enemy(this, def, position);
    this.game.scene.add(enemy.group);
    this.game.scene.add(enemy.barGroup);
    this.enemies.push(enemy);
    this.game.effects.portal(position, def.color);
    return enemy;
  }

  removeEnemy(enemy) {
    const idx = this.enemies.indexOf(enemy);
    if (idx >= 0) this.enemies.splice(idx, 1);
    enemy.dispose();
  }

  get aliveCount() {
    return this.enemies.length;
  }

  getHitMeshes() {
    const meshes = [];
    for (const e of this.enemies) {
      if (e.dead || e.spawnTimer > 0) continue;
      meshes.push(...e.meshes);
    }
    return meshes;
  }

  fireProjectile(origin, target, def) {
    const p = this.projectiles[this.projectileIndex];
    this.projectileIndex = (this.projectileIndex + 1) % this.projectiles.length;
    p.active = true;
    p.life = 5;
    p.damage = def.attackDamage;
    p.color = def.color;
    p.group.position.copy(origin);
    p.group.visible = true;
    p.vel.copy(target).sub(origin).normalize().multiplyScalar(def.projectileSpeed || 14);
    p.mat.color.set(def.color);
    p.spriteMat.color.set(def.color);
    this.game.audio.enemyShot();
  }

  update(dt, elapsed) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.update(dt, elapsed);
    }
    const player = this.game.player;
    const chest = new THREE.Vector3(player.pos.x, player.pos.y + 1.1, player.pos.z);
    this.projectiles.forEach((p) => {
      if (!p.active) return;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.group.visible = false;
        return;
      }
      p.group.position.addScaledVector(p.vel, dt);
      p.sphere.rotation.x += dt * 4;
      p.sphere.rotation.y += dt * 3;
      if (p.group.position.distanceTo(chest) < 0.55) {
        player.takeDamage(p.damage, p.group.position);
        this.game.effects.impact(p.group.position, p.color, 6);
        p.active = false;
        p.group.visible = false;
        return;
      }
      if (this.game.level.pointBlocked(p.group.position.x, p.group.position.y, p.group.position.z, 0.1)) {
        this.game.effects.impact(p.group.position, p.color, 4);
        p.active = false;
        p.group.visible = false;
      }
    });
  }

  pickSpawnPoint() {
    const player = this.game.player;
    const candidates = shuffle(this.game.level.getSpawnCandidates(player.pos, 8));
    for (const c of candidates) {
      let clear = true;
      for (const e of this.enemies) {
        if (Math.hypot(e.group.position.x - c.x, e.group.position.z - c.z) < 2) {
          clear = false;
          break;
        }
      }
      if (clear) return c;
    }
    return candidates[0] || { x: 0, z: 0 };
  }
}

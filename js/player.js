// 一人称プレイヤー：移動、ジャンプ、段差、シールド回復、カメラ演出
import * as THREE from 'three';
import { clamp, damp, rand } from './utils.js';

export class Player {
  constructor(camera, level, config, audio) {
    this.camera = camera;
    this.level = level;
    this.config = config.player;
    this.audio = audio;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.health = this.config.maxHealth;
    this.shield = this.config.maxShield;
    this.maxHealth = this.config.maxHealth;
    this.maxShield = this.config.maxShield;
    this.dead = false;
    this.grounded = false;
    this.stepSmooth = 0;
    this.bobPhase = 0;
    this.bobY = 0;
    this.bobRoll = 0;
    this.timeSinceDamage = 99;
    this.shake = 0;
    this.footDistance = 0;
    this.moveSpeed = 0;
    this.sprinting = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.sensitivity = 1;
    this.invertY = false;
    this.aiming = false;
    this.baseFov = this.config.fov;
    this.onDamage = null;
    this.onDeath = null;
    this.lastAttacker = null;
    this.fov = this.baseFov;
    this.camera.rotation.order = 'YXZ';
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.reset({ x: 0, z: 0, yaw: 0 });
  }

  reset(spawn) {
    this.pos.set(spawn.x, 0, spawn.z);
    this.vel.set(0, 0, 0);
    this.yaw = spawn.yaw || 0;
    this.pitch = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.health = this.maxHealth;
    this.shield = this.maxShield;
    this.dead = false;
    this.grounded = false;
    this.stepSmooth = 0;
    this.bobPhase = 0;
    this.bobY = 0;
    this.bobRoll = 0;
    this.timeSinceDamage = 99;
    this.shake = 0;
    this.footDistance = 0;
    this.moveSpeed = 0;
    this.sprinting = false;
    this.aiming = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.lastAttacker = null;
    this.updateCamera(0, true);
  }

  setLook(yaw, pitch) {
    this.yaw = yaw;
    this.pitch = clamp(pitch, -Math.PI * 0.48, Math.PI * 0.48);
    this.updateCamera(0, true);
  }

  addRecoil(pitch, yaw) {
    this.recoilPitch += pitch;
    this.recoilYaw += yaw;
  }

  addShake(amount) {
    this.shake = Math.min(0.5, this.shake + amount);
  }

  get forward() {
    const v = new THREE.Vector3(0, 0, -1);
    v.applyQuaternion(this.camera.quaternion);
    return v;
  }

  get eyePosition() {
    return new THREE.Vector3(this.pos.x, this.pos.y + this.config.eyeHeight + this.stepSmooth, this.pos.z);
  }

  update(dt, input) {
    if (this.dead) {
      this.updateCamera(dt, false);
      return;
    }
    const look = input.consumeMouse();
    this.lookDeltaX = look.dx;
    this.lookDeltaY = look.dy;
    const sens = this.config.mouseSensitivity * this.sensitivity;
    this.yaw -= look.dx * sens;
    this.pitch -= look.dy * sens * (this.invertY ? -1 : 1);
    this.pitch = clamp(this.pitch, -Math.PI * 0.48, Math.PI * 0.48);

    this.recoilPitch = damp(this.recoilPitch, 0, 9, dt);
    this.recoilYaw = damp(this.recoilYaw, 0, 9, dt);

    let mx = 0;
    let mz = 0;
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    if (input.isDown('KeyW')) { mx += forwardX; mz += forwardZ; }
    if (input.isDown('KeyS')) { mx -= forwardX; mz -= forwardZ; }
    if (input.isDown('KeyD')) { mx += rightX; mz += rightZ; }
    if (input.isDown('KeyA')) { mx -= rightX; mz -= rightZ; }
    const len = Math.hypot(mx, mz);
    if (len > 0) { mx /= len; mz /= len; }

    this.sprinting = len > 0 && (input.isDown('ShiftLeft') || input.isDown('ShiftRight'));
    const speed = this.sprinting ? this.config.sprintSpeed : this.config.walkSpeed;
    const accel = this.grounded ? 14 : 3;
    this.vel.x = damp(this.vel.x, mx * speed, accel, dt);
    this.vel.z = damp(this.vel.z, mz * speed, accel, dt);

    if (this.grounded && input.justPressed('Space')) {
      this.vel.y = this.config.jumpVelocity;
      this.grounded = false;
    }

    this.vel.y -= this.config.gravity * dt;
    if (this.vel.y < -30) this.vel.y = -30;

    const radius = this.config.radius;
    const head = this.pos.y + this.config.height;
    const moved = this.level.moveCircle(this.pos, this.vel.x * dt, this.vel.z * dt, radius, this.pos.y, head, this.config.stepHeight);
    this.pos.x = moved.x;
    this.pos.z = moved.z;

    const maxGroundY = this.pos.y + (this.grounded ? this.config.stepHeight : 0.02);
    const ground = this.level.groundAt(this.pos.x, this.pos.z, radius, maxGroundY);
    if (this.grounded) {
      if (ground >= this.pos.y - 0.35) {
        if (ground > this.pos.y + 0.01) this.stepSmooth -= ground - this.pos.y;
        this.pos.y = ground;
      } else {
        this.grounded = false;
      }
    }
    if (!this.grounded) {
      this.pos.y += this.vel.y * dt;
      if (this.vel.y <= 0 && this.pos.y <= ground) {
        const impact = -this.vel.y;
        this.pos.y = ground;
        this.vel.y = 0;
        this.grounded = true;
        if (impact > 7) {
          this.addShake(Math.min(0.18, impact * 0.012));
          this.audio.land();
        }
      }
    }
    this.stepSmooth = damp(this.stepSmooth, 0, 16, dt);

    const horizontalSpeed = Math.hypot(this.vel.x, this.vel.z);
    this.moveSpeed = horizontalSpeed;
    if (this.grounded && horizontalSpeed > 0.5) {
      this.footDistance += horizontalSpeed * dt;
      if (this.footDistance > 2.1) {
        this.footDistance = 0;
        this.audio.footstep();
      }
    }

    this.timeSinceDamage += dt;
    if (this.timeSinceDamage > this.config.shieldRegenDelay && this.shield < this.maxShield) {
      this.shield = Math.min(this.maxShield, this.shield + this.config.shieldRegenRate * dt);
    }

    const movingFactor = clamp(horizontalSpeed / this.config.walkSpeed, 0, 1.3);
    if (this.grounded) {
      this.bobPhase += horizontalSpeed * dt * 1.75;
      this.bobY = damp(this.bobY, Math.sin(this.bobPhase * 2) * 0.032 * movingFactor, 18, dt);
      this.bobRoll = damp(this.bobRoll, Math.sin(this.bobPhase) * 0.0035 * movingFactor, 12, dt);
    } else {
      this.bobY = damp(this.bobY, 0, 8, dt);
      this.bobRoll = damp(this.bobRoll, 0, 8, dt);
    }

    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.updateCamera(dt, false);
  }

  updateCamera(dt, instant) {
    const targetFov = this.aiming
      ? this.baseFov - 10
      : this.baseFov + (this.sprinting && this.moveSpeed > 2 ? 6 : 0);
    this.fov = instant ? targetFov : damp(this.fov, targetFov, 8, dt);
    if (Math.abs(this.camera.fov - this.fov) > 0.01) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
    const shake = this.shake;
    const sx = rand(-1, 1) * shake * 0.12;
    const sy = rand(-1, 1) * shake * 0.12;
    const sr = rand(-1, 1) * shake * 0.02;
    this.camera.position.set(
      this.pos.x + sx,
      this.pos.y + this.config.eyeHeight + this.stepSmooth + this.bobY + sy,
      this.pos.z
    );
    this.camera.rotation.set(
      this.pitch + this.recoilPitch + sy * 0.5,
      this.yaw + this.recoilYaw + sx * 0.4,
      this.bobRoll + sr,
      'YXZ'
    );
  }

  takeDamage(amount, sourcePos = null) {
    if (this.dead || amount <= 0) return 0;
    let remaining = amount;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
      if (absorbed > 0) this.audio.shieldHit();
    }
    if (remaining > 0) {
      this.health = Math.max(0, this.health - remaining);
      this.audio.hurt();
    }
    this.timeSinceDamage = 0;
    this.addShake(0.09 + Math.min(0.15, amount * 0.004));
    if (sourcePos) this.lastAttacker = { x: sourcePos.x, z: sourcePos.z };
    if (this.onDamage) this.onDamage(amount, sourcePos);
    if (this.health <= 0 && !this.dead) {
      this.dead = true;
      if (this.onDeath) this.onDeath();
    }
    return amount;
  }

  heal(amount) {
    const before = this.health;
    this.health = Math.min(this.maxHealth, this.health + amount);
    return this.health - before;
  }

  addShield(amount) {
    const before = this.shield;
    this.shield = Math.min(this.maxShield, this.shield + amount);
    return this.shield - before;
  }
}

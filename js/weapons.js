// 武器：3Dビューモデル、ヒットスキャン射撃、リロード、武器切替、エイム
import * as THREE from 'three';
import { clamp, damp, lerp, rand } from './utils.js';

export class WeaponSystem {
  constructor(game) {
    this.game = game;
    this.defs = game.data.weapons;
    this.states = [];
    this.models = [];
    this.current = 0;
    this.switchTimer = 0;
    this.kick = 0;
    this.flashTimer = 0;
    this.reloadAnim = 0;
    this.raycaster = new THREE.Raycaster();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.01, 5);
    this.camera.position.set(0, 0, 0);
    const hemi = new THREE.HemisphereLight(0x9fd8ff, 0x241428, 1.8);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff, 2.4);
    dir.position.set(1.2, 2, 1.5);
    this.scene.add(dir);
    const rim = new THREE.DirectionalLight(0xff2d95, 0.8);
    rim.position.set(-1, 0.5, -1);
    this.scene.add(rim);
    this.buildModels();
    this.reset();
  }

  makeMaterials(def) {
    return {
      body: new THREE.MeshLambertMaterial({ color: 0x34435a, emissive: 0x05070c }),
      dark: new THREE.MeshLambertMaterial({ color: 0x121722 }),
      metal: new THREE.MeshLambertMaterial({ color: 0x71819b }),
      grip: new THREE.MeshLambertMaterial({ color: 0x1b2331 }),
      hand: new THREE.MeshLambertMaterial({ color: 0x2e4058, emissive: 0x060a12 }),
      neon: new THREE.MeshBasicMaterial({ color: def.color, toneMapped: false }),
    };
  }

  addBox(group, mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    group.add(mesh);
    return mesh;
  }

  addCylinder(group, mat, r, len, x, y, z, rx = Math.PI / 2) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    group.add(mesh);
    return mesh;
  }

  buildModels() {
    this.defs.forEach((def) => {
      const group = new THREE.Group();
      const mats = this.makeMaterials(def);
      let muzzlePos = new THREE.Vector3(0, 0.03, -0.31);
      let basePos = new THREE.Vector3(0.17, -0.10, -0.68);
      if (def.model === 'smg') {
        basePos = new THREE.Vector3(0.24, -0.20, -0.95);
        // コンパクトなSMG。後端を短くして、視点カメラに近づきすぎないようにする。
        this.addBox(group, mats.body, 0.075, 0.105, 0.30, 0, 0, -0.02);
        this.addBox(group, mats.metal, 0.058, 0.035, 0.33, 0, 0.072, -0.04);
        this.addBox(group, mats.dark, 0.062, 0.06, 0.13, 0, 0.02, -0.24);
        this.addCylinder(group, mats.metal, 0.016, 0.26, 0.04, 0.055, -0.26);
        this.addBox(group, mats.dark, 0.04, 0.04, 0.04, 0.04, 0.055, -0.40);
        const smgMuzzle = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.005, 5, 12), mats.neon);
        smgMuzzle.position.set(0.04, 0.055, -0.42);
        group.add(smgMuzzle);
        this.addBox(group, mats.grip, 0.055, 0.14, 0.075, 0, -0.105, 0.10, -0.2);
        this.addBox(group, mats.dark, 0.045, 0.14, 0.06, 0, -0.12, 0.0, 0.12);
        this.addBox(group, mats.grip, 0.05, 0.07, 0.12, 0, 0.01, 0.16);
        this.addBox(group, mats.hand, 0.082, 0.075, 0.10, 0.026, -0.145, 0.09, -0.15);
        this.addBox(group, mats.hand, 0.07, 0.06, 0.10, -0.028, -0.075, -0.15);
        this.addBox(group, mats.neon, 0.014, 0.006, 0.22, 0, 0.093, -0.05);
        this.addBox(group, mats.neon, 0.006, 0.03, 0.12, 0.039, 0.02, -0.08);
        const sight = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 5, 12), mats.neon);
        sight.position.set(0, 0.105, -0.02);
        group.add(sight);
        muzzlePos = new THREE.Vector3(0.04, 0.055, -0.44);
      } else if (def.model === 'shotgun') {
        basePos = new THREE.Vector3(0.22, -0.18, -0.90);
        this.addBox(group, mats.body, 0.088, 0.10, 0.26, 0, 0, -0.01);
        [-0.024, 0.024].forEach((x) => this.addCylinder(group, mats.metal, 0.018, 0.36, x, 0.07, -0.24));
        this.addBox(group, mats.neon, 0.085, 0.018, 0.018, 0, 0.07, -0.42);
        this.addBox(group, mats.dark, 0.078, 0.065, 0.14, 0, -0.045, -0.18);
        this.addBox(group, mats.grip, 0.055, 0.13, 0.07, 0, -0.10, 0.08, -0.2);
        this.addBox(group, mats.grip, 0.06, 0.09, 0.14, 0, -0.02, 0.18);
        this.addBox(group, mats.hand, 0.082, 0.075, 0.10, 0.026, -0.145, 0.07, -0.15);
        this.addBox(group, mats.hand, 0.07, 0.06, 0.11, -0.04, -0.065, -0.16);
        this.addBox(group, mats.neon, 0.016, 0.006, 0.18, 0, 0.083, -0.05);
        this.addBox(group, mats.neon, 0.006, 0.028, 0.10, 0.046, 0.015, -0.06);
        muzzlePos = new THREE.Vector3(0, 0.07, -0.43);
      } else {
        basePos = new THREE.Vector3(0.22, -0.18, -0.90);
        this.addBox(group, mats.body, 0.066, 0.09, 0.26, 0, 0, -0.02);
        this.addBox(group, mats.metal, 0.055, 0.045, 0.28, 0, 0.055, -0.03);
        this.addCylinder(group, mats.metal, 0.013, 0.18, 0.032, 0.045, -0.21);
        this.addBox(group, mats.dark, 0.028, 0.028, 0.035, 0.032, 0.045, -0.31);
        const pistolMuzzle = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 5, 12), mats.neon);
        pistolMuzzle.position.set(0.032, 0.045, -0.33);
        group.add(pistolMuzzle);
        this.addBox(group, mats.dark, 0.045, 0.025, 0.09, 0, -0.05, 0.0);
        this.addBox(group, mats.grip, 0.055, 0.15, 0.075, 0, -0.105, 0.075, -0.22);
        this.addBox(group, mats.hand, 0.075, 0.07, 0.09, 0.026, -0.145, 0.065, -0.15);
        this.addBox(group, mats.neon, 0.012, 0.006, 0.18, 0, 0.083, -0.05);
        this.addBox(group, mats.neon, 0.006, 0.022, 0.09, 0.034, 0.02, -0.06);
        this.addBox(group, mats.metal, 0.016, 0.018, 0.02, 0, 0.09, -0.18);
        this.addBox(group, mats.metal, 0.028, 0.014, 0.02, 0, 0.09, 0.08);
        muzzlePos = new THREE.Vector3(0.032, 0.045, -0.34);
      }
      const flashMat = new THREE.SpriteMaterial({
        map: this.game.effects.glowTexture,
        color: def.color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const flash = new THREE.Sprite(flashMat);
      flash.position.copy(muzzlePos);
      flash.scale.setScalar(0.2);
      group.add(flash);
      group.position.copy(basePos);
      group.scale.setScalar(1.0);
      group.visible = false;
      this.scene.add(group);
      this.models.push({ group, muzzle: muzzlePos.clone(), flash, flashMat, basePos });
    });
  }

  reset() {
    this.states = this.defs.map((def) => ({
      mag: def.magazine,
      reserve: def.reserveMax === undefined ? 0 : def.reserveMax,
      cooldown: 0,
      reloading: false,
      reloadTimer: 0,
    }));
    this.current = 0;
    this.switchTimer = 0;
    this.kick = 0;
    this.flashTimer = 0;
    this.reloadAnim = 0;
    this.models.forEach((m, i) => { m.group.visible = i === 0; });
    this.updateHud();
  }

  get def() {
    return this.defs[this.current];
  }

  get state() {
    return this.states[this.current];
  }

  getSpread() {
    let s = this.def.spread;
    if (this.game.input.right && !this.state.reloading) s *= 0.55;
    const speedFactor = clamp(this.game.player.moveSpeed / this.game.player.config.walkSpeed, 0, 1.4);
    s *= 1 + speedFactor * 0.9;
    s += Math.abs(this.game.player.recoilPitch) * 0.15;
    return s;
  }

  switchTo(index) {
    if (index < 0 || index >= this.defs.length || index === this.current) return;
    this.current = index;
    this.switchTimer = 0.32;
    this.state.reloading = false;
    this.state.reloadTimer = 0;
    this.reloadAnim = 0;
    this.models.forEach((m, i) => { m.group.visible = i === index; });
    this.game.audio.empty();
    this.updateHud();
  }

  cycle(dir) {
    if (this.defs.length < 2) return;
    const next = (this.current + (dir > 0 ? 1 : -1) + this.defs.length) % this.defs.length;
    this.switchTo(next);
  }

  startReload() {
    const s = this.state;
    const def = this.def;
    if (s.reloading || s.mag >= def.magazine) return;
    if (s.reserve === 0) {
      this.game.audio.empty();
      return;
    }
    s.reloading = true;
    s.reloadTimer = def.reloadTime;
    this.game.audio.reload();
    this.game.hud.showReload(def.reloadTime);
  }

  finishReload() {
    const s = this.state;
    const def = this.def;
    const need = def.magazine - s.mag;
    if (s.reserve === -1) {
      s.mag = def.magazine;
    } else {
      const take = Math.min(need, s.reserve);
      s.mag += take;
      s.reserve -= take;
    }
    s.reloading = false;
    s.reloadTimer = 0;
    this.game.audio.reloadDone();
    this.game.hud.hideReload();
    this.updateHud();
  }

  addAmmo(fraction = 0.5) {
    let added = 0;
    this.states.forEach((s, i) => {
      const def = this.defs[i];
      if (def.reserveMax > 0) {
        const before = s.reserve;
        s.reserve = Math.min(def.reserveMax, s.reserve + Math.ceil(def.reserveMax * fraction));
        added += s.reserve - before;
      }
    });
    this.updateHud();
    return added;
  }

  updateHud() {
    if (this.game.hud) this.game.hud.updateWeapon(this.def, this.state, this.current, this.defs.length);
  }

  update(dt, input) {
    this.states.forEach((s) => {
      if (s.cooldown > 0) s.cooldown -= dt;
      if (s.reloading) {
        s.reloadTimer -= dt;
        this.reloadAnim = 1 - s.reloadTimer / this.def.reloadTime;
        if (s.reloadTimer <= 0) this.finishReload();
      }
    });
    if (this.switchTimer > 0) this.switchTimer -= dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;

    const aiming = input.right && !this.state.reloading && this.switchTimer <= 0;
    this.game.player.aiming = aiming;

    if (input.wheel !== 0) this.cycle(input.wheel);
    for (let i = 0; i < this.defs.length; i++) {
      if (input.justPressed(`Digit${i + 1}`)) this.switchTo(i);
    }
    if (input.justPressed('KeyR')) this.startReload();

    if (this.switchTimer <= 0 && !this.state.reloading) {
      const wantsFire = this.def.auto ? input.left : input.leftPressed;
      if (wantsFire) this.tryFire();
    }

    this.updateViewModel(dt, aiming);
    if (this.state.reloading) {
      this.game.hud.updateReload(1 - this.state.reloadTimer / this.def.reloadTime);
    }
    this.updateHud();
  }

  tryFire() {
    const s = this.state;
    const def = this.def;
    if (s.reloading || s.cooldown > 0 || this.switchTimer > 0) return;
    if (s.mag <= 0) {
      this.game.audio.empty();
      this.startReload();
      return;
    }
    s.mag -= 1;
    s.cooldown = 1 / def.fireRate;
    this.flashTimer = 0.055;
    this.kick = Math.min(1.4, this.kick + def.kick * 4);
    this.game.stats.shots += 1;
    this.game.player.addRecoil(def.recoil * rand(0.85, 1.15), rand(-1, 1) * def.recoil * 0.35);
    this.game.player.addShake(0.015 + def.kick * 0.03);
    this.game.audio.shoot(def.sound);

    const camera = this.game.player.camera;
    camera.updateMatrixWorld();
    const origin = camera.position.clone();
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const spread = this.getSpread();
    const targets = this.game.level.raycastMeshes.concat(this.game.enemies.getHitMeshes());
    const model = this.models[this.current];
    model.group.updateMatrixWorld(true);
    const localMuzzle = model.group.localToWorld(model.muzzle.clone());
    const muzzleWorld = camera.localToWorld(localMuzzle.clone());
    let anyHit = false;
    let anyCrit = false;

    for (let p = 0; p < (def.pellets || 1); p++) {
      const dir = forward.clone()
        .addScaledVector(right, rand(-1, 1) * spread)
        .addScaledVector(up, rand(-1, 1) * spread)
        .normalize();
      this.raycaster.set(origin, dir);
      this.raycaster.far = def.range;
      const hits = this.raycaster.intersectObjects(targets, false);
      let end = origin.clone().addScaledVector(dir, def.range);
      if (hits.length > 0) {
        const hit = hits[0];
        end = hit.point.clone();
        const enemy = hit.object.userData.enemy;
        if (enemy && !enemy.dead) {
          const dist = origin.distanceTo(hit.point);
          const start = def.falloffStart ?? def.range;
          const finish = def.falloffEnd ?? def.range;
          const t = clamp((dist - start) / Math.max(0.001, finish - start), 0, 1);
          const factor = lerp(1, def.minDamageFactor ?? 0.6, t);
          const critical = hit.point.y > enemy.center.y + enemy.height * 0.12;
          const damage = Math.max(1, Math.round(def.damage * factor * (critical ? def.headshotMultiplier : 1)));
          enemy.takeDamage(damage, critical, dir);
          anyHit = true;
          anyCrit = anyCrit || critical;
          this.game.effects.impact(hit.point, def.color, 3);
        } else {
          this.game.effects.impact(hit.point, '#9fd8ff', 5);
        }
      }
      if (p < 4) this.game.effects.tracer(muzzleWorld, end, def.color, 0.06);
    }

    if (anyHit) {
      this.game.stats.hits += 1;
      this.game.hud.hitmarker(anyCrit);
      this.game.audio.hit(anyCrit);
    }
    this.updateHud();
  }

  debugFire() {
    if (this.switchTimer > 0 || this.state.reloading) return;
    this.state.cooldown = 0;
    this.tryFire();
  }

  updateViewModel(dt, aiming) {
    const model = this.models[this.current];
    const player = this.game.player;
    const def = this.def;
    const swayX = clamp(-player.lookDeltaX * 0.00035, -0.025, 0.025);
    const swayY = clamp(player.lookDeltaY * 0.00035, -0.025, 0.025);
    const bob = Math.sin(player.bobPhase * 2) * 0.007 * clamp(player.moveSpeed / 5, 0, 1);
    const aimBlend = aiming ? 1 : 0;
    const targetX = lerp(model.basePos.x + swayX, 0.0, aimBlend * 0.9);
    const targetY = lerp(model.basePos.y + swayY + bob, -0.18, aimBlend * 0.9);
    const targetZ = lerp(model.basePos.z, -0.45, aimBlend * 0.8);

    this.kick = damp(this.kick, 0, 12, dt);
    const switchOffset = (this.switchTimer / 0.32) * 0.22;
    const reload = this.state.reloading ? Math.sin(this.reloadAnim * Math.PI) : 0;

    model.group.position.x = damp(model.group.position.x, targetX, 14, dt);
    model.group.position.y = damp(model.group.position.y, targetY - switchOffset - reload * 0.16, 14, dt);
    model.group.position.z = damp(model.group.position.z, targetZ + this.kick * 0.05, 14, dt);
    model.group.rotation.x = damp(model.group.rotation.x, -this.kick * 0.12 - reload * 0.65, 14, dt);
    model.group.rotation.z = damp(model.group.rotation.z, reload * 0.35 + swayX * 2, 10, dt);
    model.group.rotation.y = damp(model.group.rotation.y, -0.3 + swayX * 1.5, 10, dt);

    model.flash.visible = this.flashTimer > 0;
    if (model.flash.visible) {
      model.flashMat.opacity = clamp(this.flashTimer / 0.055, 0, 1);
      model.flash.scale.setScalar(0.26 + rand(0, 0.14));
      model.flash.material.rotation = rand(0, Math.PI * 2);
    }
    player.lookDeltaX = 0;
    player.lookDeltaY = 0;
  }

  render(renderer) {
    if (!this.models[this.current]) return;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }

  onResize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}

// パーティクル、トレーサー、衝撃エフェクトをすべてプールして描画コストを抑える
import * as THREE from 'three';
import { makeGlowTexture, makeSoftDotTexture, rand } from './utils.js';

export class Effects {
  constructor(scene, config) {
    this.scene = scene;
    this.maxParticles = Math.max(60, config.render.maxParticles || 240);
    this.particles = [];
    this.particleCursor = 0;
    this.tracerCursor = 0;
    this.flashCursor = 0;
    this.ringCursor = 0;
    this.dotTexture = makeSoftDotTexture();
    this.glowTexture = makeGlowTexture('#ffffff');
    this.initParticles();
    this.initTracers();
    this.initFlashes();
    this.initRings();
  }

  initParticles() {
    const count = this.maxParticles;
    this.pPositions = new Float32Array(count * 3);
    this.pColors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.pPositions[i * 3 + 1] = -9999;
      this.particles.push({ life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0, gravity: 0, r: 0, g: 0, b: 0 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPositions, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.pColors, 3).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.PointsMaterial({
      size: 0.12,
      map: this.dotTexture,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      alphaTest: 0.01,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.scene.add(this.points);
  }

  initTracers() {
    this.tracerMax = 28;
    this.tracerPositions = new Float32Array(this.tracerMax * 2 * 3);
    this.tracerColors = new Float32Array(this.tracerMax * 2 * 3);
    for (let i = 0; i < this.tracerMax * 2; i++) this.tracerPositions[i * 3 + 1] = -9999;
    this.tracers = [];
    for (let i = 0; i < this.tracerMax; i++) this.tracers.push({ life: 0, maxLife: 0.07 });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.tracerPositions, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.tracerColors, 3).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.tracerLines = new THREE.LineSegments(geo, mat);
    this.tracerLines.frustumCulled = false;
    this.scene.add(this.tracerLines);
  }

  initFlashes() {
    this.flashes = [];
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.scale.setScalar(0.4);
      this.scene.add(sprite);
      this.flashes.push({ sprite, life: 0, maxLife: 0.12, size: 0.4 });
    }
    this.flashGeo = geo;
  }

  initRings() {
    this.rings = [];
    const geo = new THREE.TorusGeometry(0.7, 0.045, 6, 28);
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.rings.push({ mesh, life: 0, maxLife: 0.7, maxScale: 2.4 });
    }
    this.ringGeo = geo;
  }

  spawnBurst(position, count, color, options = {}) {
    const { speed = 4, life = 0.6, gravity = 7, upward = 0.5 } = options;
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
      p.life = life * rand(0.6, 1.15);
      p.maxLife = p.life;
      p.vx = rand(-1, 1) * speed;
      p.vy = rand(-0.2, 1) * speed * upward + 1;
      p.vz = rand(-1, 1) * speed;
      p.gravity = gravity;
      const variation = rand(0.65, 1.15);
      p.r = Math.min(1, c.r * variation);
      p.g = Math.min(1, c.g * variation);
      p.b = Math.min(1, c.b * variation);
      const idx = (this.particleCursor === 0 ? this.maxParticles - 1 : this.particleCursor - 1);
      this.pPositions[idx * 3] = position.x + rand(-0.08, 0.08);
      this.pPositions[idx * 3 + 1] = position.y + rand(-0.08, 0.08);
      this.pPositions[idx * 3 + 2] = position.z + rand(-0.08, 0.08);
    }
  }

  tracer(from, to, color, life = 0.07) {
    const index = this.tracerCursor;
    this.tracerCursor = (this.tracerCursor + 1) % this.tracerMax;
    const t = this.tracers[index];
    t.life = life;
    t.maxLife = life;
    const i0 = index * 6;
    this.tracerPositions[i0] = from.x;
    this.tracerPositions[i0 + 1] = from.y;
    this.tracerPositions[i0 + 2] = from.z;
    this.tracerPositions[i0 + 3] = to.x;
    this.tracerPositions[i0 + 4] = to.y;
    this.tracerPositions[i0 + 5] = to.z;
    const c = new THREE.Color(color);
    this.tracerColors[i0] = c.r;
    this.tracerColors[i0 + 1] = c.g;
    this.tracerColors[i0 + 2] = c.b;
    this.tracerColors[i0 + 3] = c.r;
    this.tracerColors[i0 + 4] = c.g;
    this.tracerColors[i0 + 5] = c.b;
    this.tracerLines.geometry.attributes.position.needsUpdate = true;
    this.tracerLines.geometry.attributes.color.needsUpdate = true;
  }

  impact(position, color, count = 5) {
    const f = this.flashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % this.flashes.length;
    f.sprite.position.copy(position);
    f.sprite.material.color.set(color);
    f.sprite.material.opacity = 1;
    f.sprite.material.rotation = rand(0, Math.PI * 2);
    f.size = rand(0.35, 0.55);
    f.sprite.scale.setScalar(f.size);
    f.sprite.visible = true;
    f.life = f.maxLife;
    this.spawnBurst(position, count, color, { speed: 2.6, life: 0.28, gravity: 5, upward: 0.4 });
  }

  explosion(position, color) {
    this.spawnBurst(position, 26, color, { speed: 5.5, life: 0.8, gravity: 6, upward: 0.6 });
    this.spawnBurst(position, 10, '#ffffff', { speed: 3, life: 0.35, gravity: 2, upward: 0.5 });
    this.impact(position, color, 0);
    const f = this.flashes[this.flashCursor];
    f.sprite.material.color.set('#ffffff');
    f.sprite.scale.setScalar(1.4);
    f.sprite.material.opacity = 0.9;
    f.sprite.visible = true;
    f.life = f.maxLife;
    this.flashCursor = (this.flashCursor + 1) % this.flashes.length;
  }

  portal(position, color) {
    const ring = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.rings.length;
    ring.mesh.position.set(position.x, 0.06, position.z);
    ring.mesh.scale.setScalar(0.25);
    ring.mesh.material.color.set(color);
    ring.mesh.material.opacity = 0.9;
    ring.mesh.visible = true;
    ring.life = ring.maxLife;
    this.spawnBurst(new THREE.Vector3(position.x, 0.2, position.z), 12, color, {
      speed: 1.2, life: 0.9, gravity: -1.2, upward: 1,
    });
  }

  update(dt) {
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      const i3 = i * 3;
      if (p.life <= 0) {
        this.pPositions[i3 + 1] = -9999;
        this.pColors[i3] = this.pColors[i3 + 1] = this.pColors[i3 + 2] = 0;
        continue;
      }
      p.vy -= p.gravity * dt;
      this.pPositions[i3] += p.vx * dt;
      this.pPositions[i3 + 1] += p.vy * dt;
      this.pPositions[i3 + 2] += p.vz * dt;
      const fade = p.life / p.maxLife;
      this.pColors[i3] = p.r * fade;
      this.pColors[i3 + 1] = p.g * fade;
      this.pColors[i3 + 2] = p.b * fade;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;

    let tracerChanged = false;
    for (let i = 0; i < this.tracerMax; i++) {
      const t = this.tracers[i];
      if (t.life <= 0) continue;
      t.life -= dt;
      const i0 = i * 6;
      if (t.life <= 0) {
        this.tracerPositions[i0 + 1] = -9999;
        this.tracerPositions[i0 + 4] = -9999;
        this.tracerColors[i0] = this.tracerColors[i0 + 1] = this.tracerColors[i0 + 2] = 0;
        this.tracerColors[i0 + 3] = this.tracerColors[i0 + 4] = this.tracerColors[i0 + 5] = 0;
      } else {
        const fade = t.life / t.maxLife;
        this.tracerColors[i0] *= 0.98;
        this.tracerColors[i0 + 1] *= 0.98;
        this.tracerColors[i0 + 2] *= 0.98;
        this.tracerColors[i0 + 3] = this.tracerColors[i0] * fade;
        this.tracerColors[i0 + 4] = this.tracerColors[i0 + 1] * fade;
        this.tracerColors[i0 + 5] = this.tracerColors[i0 + 2] * fade;
      }
      tracerChanged = true;
    }
    if (tracerChanged) {
      this.tracerLines.geometry.attributes.position.needsUpdate = true;
      this.tracerLines.geometry.attributes.color.needsUpdate = true;
    }

    this.flashes.forEach((f) => {
      if (f.life <= 0) return;
      f.life -= dt;
      if (f.life <= 0) {
        f.sprite.visible = false;
        f.sprite.material.opacity = 0;
        return;
      }
      const k = f.life / f.maxLife;
      f.sprite.material.opacity = k;
      f.sprite.scale.setScalar(f.size * (1 + (1 - k) * 1.5));
    });

    this.rings.forEach((r) => {
      if (r.life <= 0) return;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        return;
      }
      const k = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(0.25 + k * r.maxScale);
      r.mesh.material.opacity = 0.9 * (1 - k);
    });
  }
}

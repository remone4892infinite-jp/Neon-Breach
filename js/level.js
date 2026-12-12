// JSONから3Dステージを構築し、当たり判定を提供するモジュール
import * as THREE from 'three';
import {
  clamp, makeCanvasTexture, makeGlowTexture, disposeObject, seededRandom, segmentAABB,
} from './utils.js';

export class Level {
  constructor(scene, data) {
    this.scene = scene;
    this.data = data;
    this.group = new THREE.Group();
    this.group.name = `level-${data.id}`;
    this.colliders = [];
    this.raycastMeshes = [];
    this.billboards = [];
    this.beaconRings = [];
    this.lights = [];
    this.dust = null;
    this.elapsed = 0;
    this.bounds = { w: data.size.w, d: data.size.d };

    this.buildFloor();
    this.buildWalls();
    this.buildNeon();
    this.buildBillboards();
    this.buildBeacon();
    this.buildSkyline();
    this.buildStars();
    this.buildDust();
    this.buildLights();
    scene.add(this.group);
  }

  color(key, fallback) {
    return this.data.colors?.[key] || fallback;
  }

  buildFloor() {
    const { w, d } = this.data.size;
    const rng = seededRandom(this.data.id + '-floor');
    const floorTex = makeCanvasTexture(256, 256, (ctx, cw, ch) => {
      ctx.fillStyle = this.color('floor', '#0a101c');
      ctx.fillRect(0, 0, cw, ch);
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.006 + rng() * 0.012})`;
        ctx.fillRect(rng() * cw, rng() * ch, 8 + rng() * 40, 6 + rng() * 30);
      }
      ctx.strokeStyle = this.color('grid', '#16394a');
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1;
      for (let i = 0; i <= 8; i++) {
        const p = (i / 8) * cw;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, ch);
        ctx.moveTo(0, p);
        ctx.lineTo(cw, p);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 2;
      for (let i = 0; i <= 2; i++) {
        const p = (i / 2) * cw;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, ch);
        ctx.moveTo(0, p);
        ctx.lineTo(cw, p);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }, { repeat: [w / 8, d / 8] });

    const floorMat = new THREE.MeshLambertMaterial({ map: floorTex, color: 0xffffff });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = false;
    this.group.add(floor);
    this.raycastMeshes.push(floor);

    // ステージ外の地面（遠景用）
    const outer = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshLambertMaterial({ color: 0x04060b })
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.06;
    this.group.add(outer);

    // 中央の光だまり
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.55, d * 0.55),
      new THREE.MeshBasicMaterial({
        map: makeGlowTexture(this.color('accent', '#22e0ff')),
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.015;
    this.group.add(glow);
  }

  buildWalls() {
    const walls = this.data.walls;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x030509 });
    const mesh = new THREE.InstancedMesh(geo, mat, walls.length);
    const dummy = new THREE.Object3D();
    const baseColor = new THREE.Color(this.color('wall', '#141e30'));

    walls.forEach((wall, i) => {
      const y = wall.y || 0;
      dummy.position.set(wall.x, y, wall.z);
      dummy.scale.set(wall.w, wall.h, wall.d);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const c = wall.color ? new THREE.Color(wall.color) : baseColor;
      mesh.setColorAt(i, c);
      this.colliders.push({
        minX: wall.x - wall.w / 2,
        maxX: wall.x + wall.w / 2,
        minY: y,
        maxY: y + wall.h,
        minZ: wall.z - wall.d / 2,
        maxZ: wall.z + wall.d / 2,
      });
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.group.add(mesh);
    this.raycastMeshes.push(mesh);
    this.wallsMesh = mesh;
  }

  buildNeon() {
    const neon = this.data.neon || [];
    if (neon.length === 0) return;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const mesh = new THREE.InstancedMesh(geo, mat, neon.length);
    const dummy = new THREE.Object3D();
    neon.forEach((n, i) => {
      dummy.position.set(n.x, n.y || 0, n.z);
      dummy.scale.set(n.w, n.h, n.d);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, new THREE.Color(n.color || this.color('accent', '#22e0ff')));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.group.add(mesh);
  }

  buildBillboards() {
    (this.data.billboards || []).forEach((b, index) => {
      const tex = makeCanvasTexture(512, 160, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.strokeStyle = b.color;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3;
        const corner = 26;
        [[8, 8, 1, 1], [w - 8, 8, -1, 1], [8, h - 8, 1, -1], [w - 8, h - 8, -1, -1]].forEach(([x, y, sx, sy]) => {
          ctx.beginPath();
          ctx.moveTo(x, y + sy * corner);
          ctx.lineTo(x, y);
          ctx.lineTo(x + sx * corner, y);
          ctx.stroke();
        });
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 18;
        ctx.fillStyle = b.color;
        ctx.font = '700 52px Orbitron, sans-serif';
        ctx.fillText(b.text, w / 2, h / 2 - 14);
        ctx.shadowBlur = 8;
        ctx.globalAlpha = 0.8;
        ctx.font = '500 20px Orbitron, sans-serif';
        ctx.fillText(b.sub || '', w / 2, h / 2 + 40);
        ctx.globalAlpha = 0.06;
        ctx.fillStyle = b.color;
        for (let y = 12; y < h - 12; y += 5) ctx.fillRect(12, y, w - 24, 1);
        ctx.globalAlpha = 1;
      }, { anisotropy: 4 });
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), mat);
      mesh.position.set(b.x, b.y || 2.6, b.z);
      mesh.rotation.y = b.rotY || 0;
      mesh.renderOrder = 2;
      this.group.add(mesh);
      this.billboards.push({ mesh, base: 0.95, phase: index * 1.7 });
    });
  }

  buildBeacon() {
    const b = this.data.beacon;
    if (!b) return;
    const group = new THREE.Group();
    group.position.set(b.x, 0, b.z);
    const color = new THREE.Color(b.color || this.color('accent', '#22e0ff'));
    const isReactor = b.style === 'reactor';
    const radius = isReactor ? 1.05 : 0.16;
    const height = isReactor ? 3.1 : 3.4;

    const coreMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: isReactor ? 0.55 : 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.75, height, isReactor ? 18 : 8, 1, true), coreMat);
    core.position.y = height / 2;
    group.add(core);
    this.raycastMeshes.push(core);

    const outerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(radius * 2.2, radius * 2.6, height, 18, 1, true), outerMat);
    outer.position.y = height / 2;
    group.add(outer);

    const ringMat = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.85 });
    const ringCount = isReactor ? 4 : 3;
    for (let i = 0; i < ringCount; i++) {
      const r = isReactor ? 1.5 : 0.75;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, isReactor ? 0.045 : 0.025, 6, 32), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.5 + (i / (ringCount - 1)) * (height - 0.7);
      ring.userData.speed = (i % 2 === 0 ? 1 : -1) * (0.4 + i * 0.15);
      group.add(ring);
      this.beaconRings.push(ring);
    }

    const top = new THREE.Mesh(
      new THREE.OctahedronGeometry(isReactor ? 0.5 : 0.32, 0),
      new THREE.MeshBasicMaterial({ color, toneMapped: false })
    );
    top.position.y = height + 0.35;
    group.add(top);
    this.beaconTop = top;

    const baseGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(isReactor ? 9 : 4, isReactor ? 9 : 4),
      new THREE.MeshBasicMaterial({
        map: makeGlowTexture(b.color || '#22e0ff'),
        transparent: true,
        opacity: isReactor ? 0.32 : 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    baseGlow.rotation.x = -Math.PI / 2;
    baseGlow.position.y = 0.03;
    group.add(baseGlow);

    if (b.radius && b.radius > 0) {
      this.colliders.push({
        minX: b.x - b.radius,
        maxX: b.x + b.radius,
        minY: 0,
        maxY: 3.2,
        minZ: b.z - b.radius,
        maxZ: b.z + b.radius,
      });
    }
    this.group.add(group);
    this.beacon = group;
  }

  buildSkyline() {
    const { w, d } = this.data.size;
    const rng = seededRandom(this.data.id + '-city');
    const count = 30;
    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    towerGeo.translate(0, 0.5, 0);
    const towerColor = new THREE.Color(this.color('wall', '#1b2b45')).multiplyScalar(0.9);
    const towers = new THREE.InstancedMesh(towerGeo, new THREE.MeshLambertMaterial({ color: towerColor, emissive: 0x02040a }), count);
    const winGeo = new THREE.BoxGeometry(1, 1, 1);
    const windows = new THREE.InstancedMesh(winGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), count * 3);
    const dummy = new THREE.Object3D();
    const colors = [this.color('accent', '#22e0ff'), this.color('accent2', '#ff2d95'), '#ffb020'];
    let wi = 0;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + rng() * 0.18;
      const radius = Math.max(w, d) / 2 + 9 + rng() * 30;
      const x = Math.sin(angle) * radius;
      const z = Math.cos(angle) * radius;
      const tw = 2.5 + rng() * 5;
      const td = 2.5 + rng() * 5;
      const th = 5 + rng() * 20;
      dummy.position.set(x, 0, z);
      dummy.scale.set(tw, th, td);
      dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix);
      const winCount = 2 + Math.floor(rng() * 2);
      for (let k = 0; k < winCount && wi < count * 3; k++) {
        const wy = 1 + rng() * (th - 2);
        const inv = 1 / Math.max(0.001, Math.hypot(x, z));
        const dirX = -x * inv;
        const dirZ = -z * inv;
        const face = Math.max(tw, td) / 2 + 0.12;
        const tangent = (rng() - 0.5) * Math.min(tw, td) * 0.6;
        const wx = x + dirX * face - dirZ * tangent;
        const wz = z + dirZ * face + dirX * tangent;
        dummy.position.set(wx, wy, wz);
        dummy.scale.set(0.25 + rng() * 0.35, 0.6 + rng() * 2.4, 0.25 + rng() * 0.35);
        dummy.updateMatrix();
        windows.setMatrixAt(wi, dummy.matrix);
        windows.setColorAt(wi, new THREE.Color(colors[Math.floor(rng() * colors.length)]));
        wi++;
      }
    }
    windows.count = wi;
    towers.instanceMatrix.needsUpdate = true;
    windows.instanceMatrix.needsUpdate = true;
    if (windows.instanceColor) windows.instanceColor.needsUpdate = true;
    towers.computeBoundingSphere();
    windows.computeBoundingSphere();
    this.group.add(towers);
    this.group.add(windows);
  }

  buildStars() {
    const positions = [];
    const colors = [];
    const palette = [new THREE.Color('#9fdcff'), new THREE.Color('#ffffff'), new THREE.Color('#ff9fd8')];
    for (let i = 0; i < 420; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 80 + Math.random() * 60;
      const x = Math.sin(angle) * radius;
      const z = Math.cos(angle) * radius;
      const y = 18 + Math.random() * 90;
      positions.push(x, y, z);
      const c = palette[Math.floor(Math.random() * palette.length)];
      colors.push(c.r, c.g, c.b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.9,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      sizeAttenuation: true,
      fog: false,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.group.add(points);
  }

  buildDust() {
    const { w, d } = this.data.size;
    const count = 140;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * w;
      positions[i * 3 + 1] = 0.4 + Math.random() * 6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * d;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.07,
      color: new THREE.Color(this.color('accent', '#22e0ff')),
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.dust = new THREE.Points(geo, mat);
    this.group.add(this.dust);
  }

  buildLights() {
    (this.data.lights || []).forEach((l) => {
      const light = new THREE.PointLight(l.color, l.intensity, l.distance, 2);
      light.position.set(l.x, l.y, l.z);
      light.userData.baseIntensity = l.intensity;
      light.userData.phase = Math.random() * 10;
      this.group.add(light);
      this.lights.push(light);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 8, 6),
        new THREE.MeshBasicMaterial({ color: l.color, toneMapped: false })
      );
      bulb.position.copy(light.position);
      this.group.add(bulb);
    });
  }

  update(dt, elapsed) {
    this.elapsed = elapsed;
    this.billboards.forEach(({ mesh, base, phase }) => {
      let o = base * (0.9 + 0.1 * Math.sin(elapsed * 2.2 + phase));
      if (Math.sin(elapsed * 13 + phase * 3) > 0.985) o *= 0.35;
      mesh.material.opacity = o;
    });
    this.beaconRings.forEach((ring) => {
      ring.rotation.z += dt * ring.userData.speed;
      ring.rotation.y += dt * 0.2;
    });
    if (this.beaconTop) {
      this.beaconTop.rotation.y += dt * 0.8;
      this.beaconTop.position.y += Math.sin(elapsed * 1.6) * dt * 0.05;
    }
    if (this.dust) {
      this.dust.rotation.y += dt * 0.012;
      this.dust.position.y = Math.sin(elapsed * 0.25) * 0.15;
    }
    this.lights.forEach((light) => {
      light.intensity = light.userData.baseIntensity * (0.94 + 0.06 * Math.sin(elapsed * 3 + light.userData.phase));
    });
  }

  // ---- 当たり判定 ----

  moveCircle(pos, dx, dz, radius, feet, head, stepHeight = 0) {
    let x = pos.x + dx;
    let z = pos.z;
    ({ x, z } = this.resolveCircle(x, z, radius, feet, head, stepHeight));
    z += dz;
    ({ x, z } = this.resolveCircle(x, z, radius, feet, head, stepHeight));
    return { x, z };
  }

  resolveCircle(x, z, radius, feet, head, stepHeight) {
    for (let iter = 0; iter < 3; iter++) {
      let pushed = false;
      for (const c of this.colliders) {
        if (c.maxY <= feet + stepHeight + 1e-4) continue;
        if (c.minY >= head - 1e-4) continue;
        const cx = clamp(x, c.minX, c.maxX);
        const cz = clamp(z, c.minZ, c.maxZ);
        const ox = x - cx;
        const oz = z - cz;
        const d2 = ox * ox + oz * oz;
        if (d2 >= radius * radius) continue;
        if (d2 > 1e-8) {
          const dist = Math.sqrt(d2);
          x = cx + (ox / dist) * radius;
          z = cz + (oz / dist) * radius;
        } else {
          const dx1 = x - c.minX + radius;
          const dx2 = c.maxX - x + radius;
          const dz1 = z - c.minZ + radius;
          const dz2 = c.maxZ - z + radius;
          const m = Math.min(dx1, dx2, dz1, dz2);
          if (m === dx1) x = c.minX - radius;
          else if (m === dx2) x = c.maxX + radius;
          else if (m === dz1) z = c.minZ - radius;
          else z = c.maxZ + radius;
        }
        pushed = true;
      }
      if (!pushed) break;
    }
    return { x, z };
  }

  groundAt(x, z, radius, maxY) {
    let ground = 0;
    for (const c of this.colliders) {
      if (c.maxY > maxY + 1e-4 || c.maxY <= ground) continue;
      const cx = clamp(x, c.minX, c.maxX);
      const cz = clamp(z, c.minZ, c.maxZ);
      const ox = x - cx;
      const oz = z - cz;
      if (ox * ox + oz * oz < (radius * 0.85) ** 2) ground = c.maxY;
    }
    return ground;
  }

  pointBlocked(x, y, z, pad = 0.05) {
    for (const c of this.colliders) {
      if (x > c.minX - pad && x < c.maxX + pad &&
          y > c.minY - pad && y < c.maxY + pad &&
          z > c.minZ - pad && z < c.maxZ + pad) return true;
    }
    return false;
  }

  lineOfSight(a, b) {
    for (const c of this.colliders) {
      if (c.maxY < Math.min(a.y, b.y) - 0.05) continue;
      if (segmentAABB(a, b, c)) return false;
    }
    return true;
  }

  getSpawnCandidates(playerPos, minDistance = 7) {
    return this.data.spawnPoints
      .map((p) => ({ x: p.x, z: p.z, dist: Math.hypot(p.x - playerPos.x, p.z - playerPos.z) }))
      .filter((p) => p.dist >= minDistance)
      .sort((a, b) => b.dist - a.dist);
  }

  dispose() {
    disposeObject(this.group);
    this.group.removeFromParent();
  }
}

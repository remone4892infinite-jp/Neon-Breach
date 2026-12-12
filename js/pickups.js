// 回復・シールド・弾薬ピックアップ（敵ドロップにも対応）
import * as THREE from 'three';

const TYPES = {
  health: { color: '#35ff9e', label: '回復', amount: 30 },
  shield: { color: '#35c9ff', label: 'シールド', amount: 25 },
  ammo: { color: '#ffb020', label: '弾薬', amount: 0.5 },
};

export class PickupManager {
  constructor(game) {
    this.game = game;
    this.items = [];
    this.build();
  }

  build() {
    this.disposeItems();
    const points = this.game.level.data.pickups || [];
    points.forEach((p) => this.createItem(p.type, p.x, p.z, false));
  }

  createItem(typeKey, x, z, temporary = false) {
    const type = TYPES[typeKey];
    if (!type) return;
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const mat = new THREE.MeshBasicMaterial({ color: type.color, toneMapped: false });
    let icon;
    if (typeKey === 'health') {
      icon = new THREE.Group();
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.13), mat);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.42, 0.13), mat);
      icon.add(a, b);
    } else if (typeKey === 'shield') {
      icon = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mat);
    } else {
      icon = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.28), mat);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.3), new THREE.MeshBasicMaterial({ color: '#2a1a00', toneMapped: false }));
      icon.add(box, band);
    }
    icon.position.y = 0.65;
    group.add(icon);

    const ringMat = new THREE.MeshBasicMaterial({ color: type.color, transparent: true, opacity: 0.65, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.022, 5, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    const spriteMat = new THREE.SpriteMaterial({
      map: this.game.effects.glowTexture,
      color: type.color,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const glow = new THREE.Sprite(spriteMat);
    glow.position.y = 0.65;
    glow.scale.setScalar(1.35);
    group.add(glow);

    this.game.scene.add(group);
    this.items.push({
      type: typeKey,
      def: type,
      group,
      icon,
      ring,
      active: true,
      respawn: 0,
      phase: Math.random() * 10,
      x,
      z,
      temporary,
    });
  }

  dropAt(position) {
    const type = Math.random() < 0.5 ? 'health' : 'ammo';
    this.createItem(type, position.x, position.z, true);
    const drops = this.items.filter((i) => i.temporary);
    if (drops.length > 8) {
      this.removeItem(drops[0]);
    }
  }

  removeItem(item) {
    const idx = this.items.indexOf(item);
    if (idx >= 0) this.items.splice(idx, 1);
    this.disposeGroup(item.group);
    this.game.scene.remove(item.group);
  }

  disposeGroup(group) {
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m.map && m.map !== this.game.effects.glowTexture) m.map.dispose();
          m.dispose();
        });
      }
    });
  }

  disposeItems() {
    this.items.forEach((item) => {
      this.disposeGroup(item.group);
      this.game.scene.remove(item.group);
    });
    this.items = [];
  }

  reset() {
    this.items.forEach((item) => {
      item.active = true;
      item.respawn = 0;
      item.group.visible = true;
    });
  }

  update(dt, elapsed) {
    const player = this.game.player;
    this.items.forEach((item) => {
      if (!item.active) {
        item.respawn -= dt;
        if (item.respawn <= 0) {
          item.active = true;
          item.group.visible = true;
          this.game.effects.portal(new THREE.Vector3(item.x, 0, item.z), item.def.color);
        }
        return;
      }
      item.icon.rotation.y += dt * 1.4;
      item.icon.position.y = 0.65 + Math.sin(elapsed * 2 + item.phase) * 0.09;
      item.ring.rotation.z += dt * 0.8;
      item.ring.material.opacity = 0.45 + 0.2 * Math.sin(elapsed * 3 + item.phase);

      const dist = Math.hypot(player.pos.x - item.x, player.pos.z - item.z);
      if (dist < 1.35 && player.pos.y < 1.4) {
        this.collect(item);
      }
    });
  }

  collect(item) {
    const player = this.game.player;
    let message = '';
    let colorClass = '';
    if (item.type === 'health') {
      const healed = player.heal(item.def.amount);
      if (healed <= 0) return;
      message = `+${Math.round(healed)} HP`;
      colorClass = 'green';
    } else if (item.type === 'shield') {
      const added = player.addShield(item.def.amount);
      if (added <= 0) return;
      message = `+${Math.round(added)} SHIELD`;
      colorClass = 'cyan';
    } else {
      const added = this.game.weapons.addAmmo(item.def.amount);
      message = added > 0 ? '弾薬補給' : '弾薬は満タン';
      colorClass = 'amber';
    }
    this.game.audio.pickup();
    this.game.effects.spawnBurst(new THREE.Vector3(item.x, 0.7, item.z), 14, item.def.color, {
      speed: 2.5, life: 0.5, gravity: 3, upward: 0.6,
    });
    this.game.hud.popup(message, new THREE.Vector3(item.x, 1.0, item.z), colorClass);
    item.active = false;
    item.group.visible = false;
    item.respawn = item.temporary ? 9999 : 22;
  }
}

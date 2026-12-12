import * as THREE from 'three';

// Graphics step 4 (13-Dec-2026, effects): a shot-down jet no longer just vanishes. A copy of it falls away on fire,
// tumbling, with a black smoke trail and a few pieces breaking off, and blows up where it hits the ground.
// fx: OrdnanceFx (src/fx/ordnanceFx.js, its smoke / fire puffs); groundY(x, z): terrain height; light(): true on Low
// (half the puffs).
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class WreckFx {
  constructor(scene, fx, groundY = () => 0, light = () => false) {
    this.scene = scene;
    this.fx = fx;
    this.groundY = groundY;
    this.light = light;
    this.wrecks = [];
    this.debrisGeo = new THREE.BoxGeometry(1.4, 0.25, 0.9);
    this.debrisMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.8, metalness: 0.3 });
  }

  // target: { mesh, position, velocity } of the jet that was just destroyed
  start(target) {
    if (!target || !target.mesh) return;
    const mesh = target.mesh.clone(true);
    mesh.visible = true;
    mesh.position.copy(target.position);
    this.scene.add(mesh);
    const vel = target.velocity ? target.velocity.clone().multiplyScalar(0.85) : new THREE.Vector3();
    const spin = new THREE.Vector3((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 1.2, (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 2));
    const pieces = [];
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(this.debrisGeo, this.debrisMat);
      p.position.copy(target.position);
      p.scale.setScalar(0.6 + Math.random() * 1.2);
      this.scene.add(p);
      _v.set(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).normalize().multiplyScalar(25 + Math.random() * 35);
      pieces.push({ mesh: p, vel: _v.clone().add(vel), spin: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9) });
    }
    this.fx.airBurst(target.position, 1.6);
    this.wrecks.push({ mesh, vel, spin, t: 0, next: 0, pieces });
  }

  update(dt) {
    const step = this.light() ? 0.07 : 0.035;
    for (let i = this.wrecks.length - 1; i >= 0; i--) {
      const w = this.wrecks[i];
      w.t += dt;
      w.vel.y -= 9.8 * dt;
      w.vel.multiplyScalar(1 - 0.12 * dt);   // the broken airframe slows down as it falls
      w.mesh.position.addScaledVector(w.vel, dt);
      w.mesh.rotation.x += w.spin.x * dt;
      w.mesh.rotation.y += w.spin.y * dt;
      w.mesh.rotation.z += w.spin.z * dt;
      w.next -= dt;
      if (w.next <= 0) {
        w.next = step;
        const burn = Math.max(0.35, 1 - w.t / 20);
        _w.copy(w.vel).multiplyScalar(0.1);
        this.fx.fire.emit(w.mesh.position, _w, 4.5 * burn, 9 * burn, 0.45, 1.0, 0.5, 0.15, 0.95, 0.5);
        this.fx.smoke.emit(w.mesh.position, null, 4, 22, 9, 0.09, 0.085, 0.08, 0.75, 0.15, 1.2);
      }
      for (const p of w.pieces) {
        if (!p.mesh.visible) continue;
        p.vel.y -= 9.8 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.spin.x * dt; p.mesh.rotation.y += p.spin.y * dt;
        if (p.mesh.position.y <= this.groundY(p.mesh.position.x, p.mesh.position.z) || w.t > 12) p.mesh.visible = false;
      }
      const pos = w.mesh.position, gy = this.groundY(pos.x, pos.z);
      if (pos.y <= gy || w.t > 40) {
        if (pos.y <= gy + 5) this.fx.groundBlast(_v.set(pos.x, gy, pos.z));
        this.remove(i);
      }
    }
  }

  remove(i) {
    const w = this.wrecks[i];
    this.scene.remove(w.mesh);
    for (const p of w.pieces) this.scene.remove(p.mesh);
    this.wrecks.splice(i, 1);
  }

  clear() { while (this.wrecks.length) this.remove(this.wrecks.length - 1); }
}

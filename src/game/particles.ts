import * as THREE from 'three';

interface ParticleOptions {
  count: number;
  color: number;
  size: number;
  opacity: number;
  gravity: number;
  life: number;
}

/** Système de particules recyclées (fumée de pneus, étincelles). */
export class ParticleField {
  readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly velocities: Float32Array;
  private readonly lifes: Float32Array;
  private readonly maxLife: number;
  private readonly gravity: number;
  private cursor = 0;
  private readonly count: number;

  constructor(scene: THREE.Scene, opts: ParticleOptions) {
    this.count = opts.count;
    this.maxLife = opts.life;
    this.gravity = opts.gravity;
    this.positions = new Float32Array(opts.count * 3);
    this.velocities = new Float32Array(opts.count * 3);
    this.lifes = new Float32Array(opts.count);
    for (let i = 0; i < opts.count; i++) this.positions[i * 3 + 1] = -1000;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const mat = new THREE.PointsMaterial({
      color: opts.color,
      size: opts.size,
      transparent: true,
      opacity: opts.opacity,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  spawn(position: THREE.Vector3, amount: number, spread: number, upward: number) {
    for (let n = 0; n < amount; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.count;
      this.positions[i * 3] = position.x + (Math.random() - 0.5) * spread;
      this.positions[i * 3 + 1] = position.y + Math.random() * 0.3;
      this.positions[i * 3 + 2] = position.z + (Math.random() - 0.5) * spread;
      this.velocities[i * 3] = (Math.random() - 0.5) * 2.2;
      this.velocities[i * 3 + 1] = upward * (0.4 + Math.random());
      this.velocities[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
      this.lifes[i] = this.maxLife * (0.6 + Math.random() * 0.6);
    }
  }

  update(dt: number) {
    let changed = false;
    for (let i = 0; i < this.count; i++) {
      if (this.lifes[i] <= 0) continue;
      changed = true;
      this.lifes[i] -= dt;
      this.positions[i * 3] += this.velocities[i * 3] * dt;
      this.positions[i * 3 + 1] += this.velocities[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;
      this.velocities[i * 3 + 1] += this.gravity * dt;
      this.velocities[i * 3] *= 1 - dt * 0.8;
      this.velocities[i * 3 + 2] *= 1 - dt * 0.8;
      if (this.lifes[i] <= 0) this.positions[i * 3 + 1] = -1000;
    }
    if (changed) (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose() {
    this.points.parent?.remove(this.points);
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

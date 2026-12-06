import * as THREE from 'three';
import type { Quality } from '../state/store';
import type { WeatherKind } from '../data/tracks';

/**
 * Pluie (traînées en lines) et brouillard. La pluie réduit l'adhérence
 * transmise à la physique et modifie le brouillard de la scène.
 */
export class WeatherSystem {
  readonly group = new THREE.Group();
  private readonly drops: THREE.LineSegments;
  private readonly positions: Float32Array;
  private readonly velocities: Float32Array;
  private readonly count: number;
  private intensity = 0;
  private readonly box = 90;
  private kind: WeatherKind = 'clear';

  constructor(scene: THREE.Scene, quality: Quality) {
    this.count = quality === 'low' ? 900 : quality === 'medium' ? 2200 : 4200;
    const positions = new Float32Array(this.count * 6);
    const velocities = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) {
      this.resetDrop(positions, i);
      velocities[i] = 26 + Math.random() * 22;
    }
    this.positions = positions;
    this.velocities = velocities;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xa9c8e8, transparent: true, opacity: 0, depthWrite: false });
    this.drops = new THREE.LineSegments(geo, mat);
    this.drops.frustumCulled = false;
    this.group.add(this.drops);
    scene.add(this.group);
  }

  private resetDrop(arr: Float32Array, i: number, center = new THREE.Vector3()) {
    const x = center.x + (Math.random() - 0.5) * this.box * 2;
    const z = center.z + (Math.random() - 0.5) * this.box * 2;
    const y = 8 + Math.random() * 34;
    const len = 1.4 + Math.random() * 1.6;
    arr[i * 6] = x;
    arr[i * 6 + 1] = y;
    arr[i * 6 + 2] = z;
    arr[i * 6 + 3] = x - 0.25;
    arr[i * 6 + 4] = y - len;
    arr[i * 6 + 5] = z;
  }

  setWeather(kind: WeatherKind, scene: THREE.Scene) {
    this.kind = kind;
    this.intensity = kind === 'rain' ? 1 : 0;
    const mat = this.drops.material as THREE.LineBasicMaterial;
    mat.opacity = kind === 'rain' ? 0.42 : 0;
    if (kind === 'fog') {
      scene.fog = new THREE.FogExp2(0xaab8c6, 0.012);
    } else if (kind === 'rain') {
      scene.fog = new THREE.FogExp2(0x8b9aa8, 0.006);
    } else {
      scene.fog = new THREE.FogExp2(0xbfd6ef, 0.0016);
    }
  }

  /** Adhérence du revêtement, transmise à CarPhysics.setSurface. */
  get grip(): number {
    return this.kind === 'rain' ? 0.66 : this.kind === 'fog' ? 0.94 : 1;
  }

  get isWet() {
    return this.kind === 'rain';
  }

  update(dt: number, camera: THREE.Camera) {
    if (this.intensity === 0) return;
    const cam = camera.position;
    const attr = this.drops.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < this.count; i++) {
      const fall = this.velocities[i] * dt;
      arr[i * 6 + 1] -= fall;
      arr[i * 6 + 4] -= fall;
      arr[i * 6] -= fall * 0.16;
      arr[i * 6 + 3] -= fall * 0.16;
      if (arr[i * 6 + 1] < 0) {
        this.resetDrop(arr, i, new THREE.Vector3(cam.x, 0, cam.z));
      } else if (Math.abs(arr[i * 6] - cam.x) > this.box * 1.2 || Math.abs(arr[i * 6 + 2] - cam.z) > this.box * 1.2) {
        this.resetDrop(arr, i, new THREE.Vector3(cam.x, 0, cam.z));
      }
    }
    attr.needsUpdate = true;
  }

  dispose() {
    this.group.parent?.remove(this.group);
    this.drops.geometry.dispose();
    (this.drops.material as THREE.Material).dispose();
  }
}

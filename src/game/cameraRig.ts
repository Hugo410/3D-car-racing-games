import * as THREE from 'three';

export type CameraMode = 'chase' | 'hood' | 'cockpit' | 'bumper' | 'cinematic';

export const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Troisième personne',
  hood: 'Capot',
  cockpit: 'Cockpit',
  bumper: 'Pare-chocs',
  cinematic: 'Cinématique',
};

const ORDER: CameraMode[] = ['chase', 'hood', 'cockpit', 'bumper', 'cinematic'];

/** Caméra avec inertie, FOV dynamique et plusieurs points de vue. */
export class CameraRig {
  mode: CameraMode = 'chase';
  private readonly camera: THREE.PerspectiveCamera;
  private readonly look = new THREE.Vector3();
  private readonly desired = new THREE.Vector3();
  private readonly targetLook = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private cineAngle = 0;
  private baseFov: number;

  constructor(camera: THREE.PerspectiveCamera, baseFov = 62) {
    this.camera = camera;
    this.baseFov = baseFov;
    this.camera.fov = baseFov;
  }

  cycle(direction = 1) {
    const i = ORDER.indexOf(this.mode);
    this.mode = ORDER[(i + direction + ORDER.length) % ORDER.length];
  }

  setMode(mode: CameraMode) {
    this.mode = mode;
  }

  update(
    dt: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
    speedKmh: number,
    shake: number,
    instant = false,
  ) {
    const t = 1 - Math.exp(-dt * (instant ? 1000 : 7));
    this.camera.getWorldDirection(this.tmp);
    if (this.mode === 'chase') {
      this.offset.set(0, 2.05, 6.2);
      this.offset.applyQuaternion(quaternion);
      this.desired.copy(position).add(this.offset);
      this.desired.y += 0.9;
      this.targetLook.copy(position);
      this.targetLook.y += 1.1;
      this.targetLook.addScaledVector(this.tmp, 0);
    } else if (this.mode === 'hood') {
      this.offset.set(0, 1.18, -1.55).applyQuaternion(quaternion);
      this.desired.copy(position).add(this.offset);
      this.targetLook.copy(position).add(new THREE.Vector3(0, 1.0, -14).applyQuaternion(quaternion));
    } else if (this.mode === 'cockpit') {
      this.offset.set(0.34, 1.06, 0.25).applyQuaternion(quaternion);
      this.desired.copy(position).add(this.offset);
      this.targetLook.copy(position).add(new THREE.Vector3(0, 1.0, -14).applyQuaternion(quaternion));
    } else if (this.mode === 'bumper') {
      this.offset.set(0, 0.62, -2.6).applyQuaternion(quaternion);
      this.desired.copy(position).add(this.offset);
      this.targetLook.copy(position).add(new THREE.Vector3(0, 0.7, -16).applyQuaternion(quaternion));
    } else {
      this.cineAngle += dt * 0.35;
      const radius = 8.5;
      this.desired.set(
        position.x + Math.cos(this.cineAngle) * radius,
        position.y + 1.8,
        position.z + Math.sin(this.cineAngle) * radius,
      );
      this.targetLook.copy(position).add(new THREE.Vector3(0, 0.8, 0));
    }

    if (instant) {
      this.camera.position.copy(this.desired);
      this.look.copy(this.targetLook);
    } else {
      this.camera.position.lerp(this.desired, t);
      this.look.lerp(this.targetLook, Math.min(1, dt * 10));
    }

    if (shake > 0.01) {
      const s = shake * 0.06;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(this.look);

    const targetFov = this.baseFov + Math.min(18, (speedKmh / 320) * 22) + (this.mode === 'cockpit' ? -6 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 3);
    this.camera.updateProjectionMatrix();
  }
}

export { ORDER as CAMERA_ORDER };

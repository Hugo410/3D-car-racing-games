import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import type { CarSpec } from '../data/cars';
import { buildCarModel, disposeCarModel, type CarModel } from '../engine/carModel';
import type { BuiltTrack } from '../engine/track';
import type { CarSetup, Quality } from '../state/store';
import { addKinematicBox } from '../physics/world';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Adversaire : suit la spline du circuit avec un rythme lié à sa catégorie et
 * à la courbure, tout en restant un corps cinématique solide pour la physique.
 */
export class AICar {
  readonly root = new THREE.Group();
  readonly model: CarModel;
  readonly body: CANNON.Body;
  progress: number;
  laps = 0;
  speed: number;
  readonly skill: number;
  readonly name: string;
  private lane: number;
  private laneTarget: number;
  private laneTimer = 0;
  private baseSpeed: number;
  private readonly radius: number;

  constructor(
    scene: THREE.Scene,
    world: CANNON.World,
    track: BuiltTrack,
    spec: CarSpec,
    setup: CarSetup,
    quality: Quality,
    startProgress: number,
    skill: number,
    lane: number,
    performanceCap: number,
  ) {
    this.model = buildCarModel(spec, setup, quality);
    this.radius = Math.max(0.29, Math.min(0.44, spec.height * 0.21));
    this.model.group.position.y = -(0.34 + this.radius);
    this.root.add(this.model.group);
    scene.add(this.root);
    this.skill = skill;
    this.name = `${spec.brand} ${spec.name}`;
    this.progress = startProgress;
    this.lane = lane;
    this.laneTarget = lane;
    this.baseSpeed = Math.min(spec.topSpeed / 3.6, performanceCap) * (0.6 + skill * 0.22);
    this.speed = this.baseSpeed * 0.6;

    this.body = addKinematicBox(
      world,
      new CANNON.Vec3(spec.width / 2, spec.height * 0.28, spec.length / 2),
    );
    this.place(track, 0);
  }

  get total() {
    return this.laps + this.progress;
  }

  private place(track: BuiltTrack, dt: number) {
    const u = ((this.progress % 1) + 1) % 1;
    const p = track.curve.getPointAt(u);
    const t = track.curve.getTangentAt(u);
    const n = new THREE.Vector3(t.z, 0, -t.x).normalize();
    const lateral = this.lane * track.spec.width * 0.28;
    const x = p.x + n.x * lateral;
    const z = p.z + n.z * lateral;
    const yaw = Math.atan2(-t.x, -t.z);

    if (dt === 0) {
      this.body.position.set(x, 0.62, z);
      this.body.quaternion.setFromEuler(0, yaw, 0);
    } else {
      const vx = (x - this.body.position.x) / dt;
      const vz = (z - this.body.position.z) / dt;
      this.body.velocity.set(vx, 0, vz);
      this.body.quaternion.setFromEuler(0, yaw, 0);
    }
    this.root.position.set(x, 0, z);
    this.root.rotation.y = yaw;
  }

  update(dt: number, track: BuiltTrack) {
    const u = ((this.progress % 1) + 1) % 1;
    const t1 = track.curve.getTangentAt(u);
    const t2 = track.curve.getTangentAt((u + 0.012) % 1);
    const curvature = Math.acos(clamp(t1.dot(t2), -1, 1));
    const corner = clamp(1 - curvature * 5.5, 0.4, 1);
    const target = this.baseSpeed * corner;

    const accel = target > this.speed ? 7 + this.skill * 5 : 16;
    this.speed += clamp(target - this.speed, -accel * dt, accel * dt);
    this.speed = Math.max(6, this.speed);
    this.progress += (this.speed * dt) / track.length;
    if (this.progress >= 1) {
      this.progress -= 1;
      this.laps++;
    }

    this.laneTimer -= dt;
    if (this.laneTimer <= 0) {
      this.laneTimer = 4 + Math.random() * 5;
      this.laneTarget = clamp(this.lane + (Math.random() - 0.5) * 1.3, -1, 1);
    }
    this.lane += (this.laneTarget - this.lane) * Math.min(1, dt * 0.7);

    this.place(track, dt);
    for (const spinner of this.model.spinners) spinner.rotation.x -= (this.speed / this.radius) * dt;
  }

  dispose(scene: THREE.Scene, world: CANNON.World) {
    scene.remove(this.root);
    world.removeBody(this.body);
    disposeCarModel(this.model);
  }
}

import * as THREE from 'three';
import type { CarSpec } from '../data/cars';
import { buildCarModel, disposeCarModel, type CarModel } from '../engine/carModel';
import type { CarSetup, Quality } from '../state/store';
import type { CarPhysics, CarTelemetry } from '../physics/carPhysics';

/** Voiture du joueur : le modèle 3D suit le corps physique et sa suspension. */
export class PlayerCar {
  readonly root = new THREE.Group();
  readonly model: CarModel;
  readonly headlight: THREE.SpotLight;
  private readonly physics: CarPhysics;
  private spin = 0;

  constructor(scene: THREE.Scene, spec: CarSpec, setup: CarSetup, quality: Quality, physics: CarPhysics) {
    this.physics = physics;
    this.model = buildCarModel(spec, setup, quality);
    this.model.group.position.y = -physics.chassisHeight;
    this.root.add(this.model.group);
    scene.add(this.root);

    this.headlight = new THREE.SpotLight(0xfff0cc, 0, 90, 0.55, 0.6, 1.1);
    this.headlight.position.set(0, 0.9, -1.6);
    const target = new THREE.Object3D();
    target.position.set(0, 0.1, -30);
    this.root.add(target);
    this.headlight.target = target;
    this.root.add(this.headlight);
  }

  update(dt: number, telemetry: CarTelemetry, night: number) {
    this.root.position.copy(this.physics.body.position as unknown as THREE.Vector3);
    this.root.quaternion.copy(this.physics.body.quaternion as unknown as THREE.Quaternion);

    const wheels = this.physics.vehicle.wheelInfos;
    for (let i = 0; i < Math.min(wheels.length, this.model.wheels.length); i++) {
      const info = wheels[i];
      const pivot = this.model.wheels[i];
      pivot.position.y = this.model.wheelRadius + (this.physics.suspensionRest - info.suspensionLength);
      pivot.rotation.y = info.steering;
      this.model.spinners[i].rotation.x = -info.rotation;
    }
    this.spin += dt;
    this.headlight.intensity = night * 70;
    void this.spin;
    void telemetry;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.root);
    this.headlight.dispose();
    disposeCarModel(this.model);
  }
}

import * as CANNON from 'cannon-es';
import { getCar, withUpgrades, type CarSpec, type Upgrades } from '../data/cars';

export interface CarInput {
  throttle: number;
  brake: number;
  /** -1 (gauche) à 1 (droite). */
  steer: number;
  handbrake: boolean;
  boost: boolean;
}

export const emptyInput = (): CarInput => ({ throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false });

export interface CarTelemetry {
  /** km/h signés (négatif en marche arrière). */
  speed: number;
  rpm: number;
  gear: number;
  /** 0 = grip total, 1 = dérapage important. */
  slip: number;
  boost: number;
  damage: number;
  wheelsOnGround: number;
  speedKmh: number;
  speedMs: number;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Physique automobile basée sur CANNON.RaycastVehicle : suspension réelle,
 * transfert de masse, dérapages et collisions avec les barrières.
 */
export class CarPhysics {
  readonly spec: CarSpec;
  readonly tuned: ReturnType<typeof withUpgrades>;
  readonly body: CANNON.Body;
  readonly vehicle: CANNON.RaycastVehicle;
  readonly wheelRadius: number;
  readonly suspensionRest = 0.34;
  readonly maxEngineForce: number;
  readonly brakeForce: number;
  readonly topSpeedMs: number;
  readonly handling: number;
  readonly baseGrip: number;

  damage = 0;
  boost = 100;
  input = emptyInput();

  private steer = 0;
  private surfaceGrip = 1;
  private frontZ: number;
  private rearZ: number;
  private wheelX: number;
  private static readonly FRONT_LEFT = 0;
  private static readonly FRONT_RIGHT = 1;
  private static readonly REAR_LEFT = 2;
  private static readonly REAR_RIGHT = 3;

  constructor(world: CANNON.World, carId: string, upgrades: Upgrades) {
    this.spec = getCar(carId);
    this.tuned = withUpgrades(this.spec, upgrades);
    const spec = this.spec;

    this.wheelRadius = clamp(spec.height * 0.225, 0.3, 0.46);
    this.wheelX = spec.width * 0.485;
    const wheelbase = spec.length * 0.6;
    // CANNON.RaycastVehicle avance vers -Z (axe forward déduit de l'axe droit) :
    // l'avant du véhicule est donc en -Z, comme les modèles three.js.
    this.frontZ = -wheelbase / 2;
    this.rearZ = wheelbase / 2;

    // Le châssis est un peu plus étroit que la caisse visuelle : les rayons des
    // roues partent à l'extérieur de la boîte et ne peuvent pas l'auto-toucher.
    const half = new CANNON.Vec3(spec.width * 0.44, spec.height * 0.17, spec.length * 0.42);
    this.body = new CANNON.Body({ mass: spec.mass, angularDamping: 0.55, linearDamping: 0.02 });
    // Boîte remontée : le bas de caisse ne doit jamais racler le sol en appui.
    this.body.addShape(new CANNON.Box(half), new CANNON.Vec3(0, spec.height * 0.26, 0));
    this.body.allowSleep = false;
    world.addBody(this.body);

    this.vehicle = new CANNON.RaycastVehicle({
      chassisBody: this.body,
      indexRightAxis: 0,
      indexUpAxis: 1,
      indexForwardAxis: 2,
    });

    this.topSpeedMs = this.tuned.topSpeed / 3.6;
    this.maxEngineForce = spec.mass * Math.min(15, (this.tuned.power / spec.mass) * 40) * 0.5;
    this.brakeForce = spec.mass * 16 * this.tuned.brakes;
    this.handling = this.tuned.handling;
    this.baseGrip = this.tuned.grip;

    const axle = new CANNON.Vec3(-1, 0, 0);
    const down = new CANNON.Vec3(0, -1, 0);
    const wheels: Array<[number, number]> = [
      [this.wheelX, this.frontZ],
      [-this.wheelX, this.frontZ],
      [this.wheelX, this.rearZ],
      [-this.wheelX, this.rearZ],
    ];
    for (const [x, z] of wheels) {
      this.vehicle.addWheel({
        radius: this.wheelRadius,
        directionLocal: down,
        axleLocal: axle,
        chassisConnectionPointLocal: new CANNON.Vec3(x, 0, z),
        suspensionStiffness: 40 + this.handling * 14,
        suspensionRestLength: this.suspensionRest,
        maxSuspensionTravel: 0.3,
        // Cap de bump-stop : sans lui, une compression totale projette la voiture en l'air.
        maxSuspensionForce: spec.mass * 6,
        dampingRelaxation: 3.6,
        dampingCompression: 5.6,
        frictionSlip: 2.6 * this.baseGrip,
        rollInfluence: 0.06,
        customSlidingRotationalSpeed: -30,
        useCustomSlidingRotationalSpeed: true,
      });
    }
    this.vehicle.addToWorld(world);
  }

  /** Adhérence du revêtement : 1 = sec, ~0.62 = pluie. */
  setSurface(grip: number) {
    this.surfaceGrip = clamp(grip, 0.35, 1.1);
  }

  addDamage(amount: number) {
    this.damage = clamp(this.damage + amount, 0, 100);
  }

  reset(x: number, y: number, z: number, yaw: number) {
    this.body.position.set(x, y, z);
    this.body.quaternion.setFromEuler(0, yaw, 0);
    this.body.velocity.setZero();
    this.body.angularVelocity.setZero();
    this.vehicle.setSteeringValue(0, 0);
    this.vehicle.setSteeringValue(0, 1);
    this.steer = 0;
    this.damage = Math.max(0, this.damage);
    for (const wheel of this.vehicle.wheelInfos) {
      wheel.suspensionLength = wheel.suspensionRestLength;
      wheel.deltaRotation = 0;
    }
  }

  /** À appeler avant chaque `world.step`. */
  updateControls(dt: number) {
    const input = this.input;
    const forward = this.forwardSpeed();
    const speedKmh = Math.abs(forward) * 3.6;
    const maxForce = this.maxEngineForce * (1 - this.damage * 0.003);
    const boosting = input.boost && this.boost > 0.5 && input.throttle > 0.1;

    if (boosting) {
      this.boost = clamp(this.boost - dt * 24, 0, 100);
    } else {
      this.boost = clamp(this.boost + dt * (speedKmh > 30 ? 4 : 8), 0, 100);
    }

    const topSpeed = this.topSpeedMs * (boosting ? 1.08 : 1) * (1 - this.damage * 0.0012);
    const cap = clamp((topSpeed - Math.max(0, forward)) / 4, 0, 1);
    let engine = 0;
    let brake = 0;

    if (input.throttle > 0.01) {
      engine = maxForce * input.throttle * cap * (boosting ? 1.35 : 1);
    }

    if (input.brake > 0.01) {
      if (forward > 0.8) {
        brake = this.brakeForce * input.brake;
      } else {
        // Marche arrière limitée à ~40 km/h (le frein n'est pas appliqué).
        const revCap = clamp((12 - Math.abs(Math.min(0, forward))) / 6, 0, 1);
        engine = -maxForce * 0.5 * input.brake * revCap;
      }
    }

    if (input.handbrake) brake = Math.max(brake, this.brakeForce * 0.75);

    this.applyAero(forward);
    this.stabilize();

    const steerTarget = input.steer * 0.52 * this.handling;
    this.steer += (steerTarget - this.steer) * clamp(dt * 9, 0, 1);
    const speedFactor = 1 / (1 + Math.abs(forward) * 0.055);
    const steer = this.steer * speedFactor;
    this.vehicle.setSteeringValue(steer, CarPhysics.FRONT_LEFT);
    this.vehicle.setSteeringValue(steer, CarPhysics.FRONT_RIGHT);

    this.vehicle.applyEngineForce(engine / 2, CarPhysics.REAR_LEFT);
    this.vehicle.applyEngineForce(engine / 2, CarPhysics.REAR_RIGHT);
    this.vehicle.applyEngineForce(0, CarPhysics.FRONT_LEFT);
    this.vehicle.applyEngineForce(0, CarPhysics.FRONT_RIGHT);

    const grip = this.baseGrip * this.surfaceGrip;
    const rearGrip = input.handbrake ? grip * 0.45 : grip;
    // Attention : dans CANNON.RaycastVehicle, `brake` est un IMPULSION par pas
    // (pas une force). La valeur est donc convertie en N·s, sinon le couple de
    // freinage projette la caisse en tonneaux.
    const brakeImpulse = (brake * dt) / 4;
    for (let i = 0; i < 4; i++) {
      const rear = i >= 2;
      // Le frein à main verrouille l'arrière pour déclencher le dérapage.
      this.vehicle.setBrake(rear && input.handbrake ? this.brakeForce * dt * 0.9 : brakeImpulse, i);
      this.vehicle.wheelInfos[i].frictionSlip = (rear ? rearGrip : grip) * 2.6;
    }
  }

  /** Appui aérodynamique : plaque la voiture à haute vitesse et limite les tonneaux. */
  private applyAero(forwardSpeed: number) {
    const v = Math.abs(forwardSpeed);
    if (v < 8) return;
    const downforce = Math.min(this.body.mass * 9.82 * 0.55, 1.6 * v * v);
    this.body.applyForce(new CANNON.Vec3(0, -downforce, 0));
  }

  /**
   * Correcteur de roulis discret : évite les tonneaux à haute vitesse sans
   * empêcher les dérapages contrôlés. Ignoré quand la voiture est en l'air.
   */
  private stabilize() {
    let onGround = 0;
    for (const wheel of this.vehicle.wheelInfos) if (wheel.isInContact) onGround++;
    if (onGround < 2) return;
    const up = this.body.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
    const axis = up.cross(new CANNON.Vec3(0, 1, 0));
    const sin = Math.hypot(axis.x, axis.z);
    if (sin < 0.02) return;
    const angle = Math.atan2(sin, up.y);
    axis.scale(1 / sin, axis);
    axis.scale(angle * this.body.mass * 2, axis);
    this.body.applyTorque(axis);
  }

  private forwardSpeed(): number {
    const forward = this.body.quaternion.vmult(new CANNON.Vec3(0, 0, -1));
    return this.body.velocity.dot(forward);
  }

  getTelemetry(): CarTelemetry {
    const forwardLocal = this.body.quaternion.conjugate().vmult(this.body.velocity);
    const forward = -forwardLocal.z;
    const speed = this.body.velocity.length();
    const kmh = Math.abs(forward) * 3.6;
    const ratio = clamp(kmh / this.tuned.topSpeed, 0, 0.999);
    const gear = forward < -0.6 ? -1 : Math.min(6, 1 + Math.floor(ratio * 6));
    const inGear = ratio * 6 - Math.floor(ratio * 6);
    const rpm = forward < -0.6 ? 1200 + ratio * 3000 : 950 + inGear * 6100 + this.input.throttle * 250;
    let onGround = 0;
    for (let i = 0; i < 4; i++) if (this.vehicle.wheelInfos[i].isInContact) onGround++;
    const slip = clamp((Math.abs(forwardLocal.x) - 1.2) / 8, 0, 1);
    return {
      speed: forward * 3.6,
      speedKmh: kmh,
      speedMs: speed,
      rpm: clamp(rpm, 800, 8200),
      gear,
      slip,
      boost: this.boost,
      damage: this.damage,
      wheelsOnGround: onGround,
    };
  }

  /** Position de repos du châssis au-dessus du sol (centre du corps). */
  get chassisHeight() {
    return this.suspensionRest + this.wheelRadius;
  }

  /** Repère local des roues, utile au rendu (suspension visuelle). */
  get wheelConfig() {
    return { x: this.wheelX, frontZ: this.frontZ, rearZ: this.rearZ };
  }
}

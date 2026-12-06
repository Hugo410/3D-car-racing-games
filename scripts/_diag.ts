import * as CANNON from 'cannon-es';
import { createWorld, addGroundBody } from '../src/physics/world';
import { CarPhysics } from '../src/physics/carPhysics';
import { defaultUpgrades } from '../src/data/cars';
const world = createWorld(); addGroundBody(world);
const car = new CarPhysics(world, 'falcon-gt', defaultUpgrades());
car.reset(0, car.chassisHeight + 0.15, 0, 0);
function sim(sec: number, patch: any) {
  Object.assign(car.input, { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }, patch);
  const n = Math.round(sec*60);
  for (let i = 0; i < n; i++) { car.updateControls(1/60); world.step(1/60); }
}
sim(15, { throttle: 1 });
let frame = 0;
Object.assign(car.input, { throttle: 0, brake: 1 });
for (let i = 0; i < 90; i++) {
  car.updateControls(1/60); world.step(1/60);
  const y = car.body.position.y;
  if (i > 55 && i < 85) {
    const e = new CANNON.Vec3(); car.body.quaternion.toEuler(e);
    console.log(i, 'y', y.toFixed(2), 'vy', car.body.velocity.y.toFixed(2), 'pitch', (e.x*57.3).toFixed(1),
      'sus', car.vehicle.wheelInfos.map(w=>w.suspensionForce.toFixed(0)).join(','),
      'c', car.vehicle.wheelInfos.map(w=>w.isInContact?1:0).join(''),
      'slip', car.vehicle.wheelInfos.map(w=>w.sliding?1:0).join(''),
      'brk', car.vehicle.wheelInfos[0].brake.toFixed(0),
      'eng', car.vehicle.wheelInfos[2].engineForce.toFixed(0));
  }
}

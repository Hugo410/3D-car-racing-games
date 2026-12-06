/**
 * Vérification headless de la physique automobile (sans navigateur) :
 * accélération, vitesse max, freinage, marche arrière, direction.
 * Lancer avec `npm run check:physics`.
 */
import * as CANNON from 'cannon-es';
import { createWorld, addGroundBody } from '../src/physics/world';
import { CarPhysics } from '../src/physics/carPhysics';
import { defaultUpgrades, getCar } from '../src/data/cars';

const world = createWorld();
addGroundBody(world);
const car = new CarPhysics(world, 'falcon-gt', defaultUpgrades());
const spec = getCar('falcon-gt');
car.reset(0, car.chassisHeight + 0.15, 0, 0);

let failures = 0;
const check = (label: string, ok: boolean, info: string) => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label} — ${info}`);
  if (!ok) failures++;
};

function simulate(seconds: number, input: Partial<CarPhysics['input']>, onFrame?: (t: number) => void) {
  Object.assign(car.input, { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }, input);
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    const t = i / 60;
    car.updateControls(1 / 60);
    world.step(1 / 60);
    onFrame?.(t);
  }
}

// 1. Accélération franche
const startedAt = performance.now();
let maxSpeed = 0;
simulate(18, { throttle: 1 }, () => {
  maxSpeed = Math.max(maxSpeed, car.getTelemetry().speedKmh);
});
const tele = car.getTelemetry();
console.log(
  `\n[accélération] ${maxSpeed.toFixed(0)} km/h (fiche ${spec.topSpeed}), y=${car.body.position.y.toFixed(2)}, roues au sol=${tele.wheelsOnGround}`,
);
check('vitesse max atteinte', maxSpeed > spec.topSpeed * 0.8, `${maxSpeed.toFixed(0)} km/h >= ${(spec.topSpeed * 0.8).toFixed(0)}`);
check('vitesse max bornée', maxSpeed < spec.topSpeed * 1.15, `${maxSpeed.toFixed(0)} km/h`);
check('châssis stable au sol', Math.abs(car.body.position.y - car.chassisHeight) < 0.25, `y=${car.body.position.y.toFixed(2)}`);
check('4 roues en contact', tele.wheelsOnGround === 4, `${tele.wheelsOnGround}/4`);
check('pas de NaN', Number.isFinite(car.body.position.x) && Number.isFinite(car.body.position.y), 'position finie');

// 2. Freinage
const speedBefore = car.getTelemetry().speedKmh;
simulate(5, { brake: 1 });
const afterBrake = car.getTelemetry().speedKmh;
check('freinage efficace', afterBrake < speedBefore * 0.1, `${speedBefore.toFixed(0)} → ${afterBrake.toFixed(0)} km/h`);

// 3. Marche arrière
simulate(2.5, { brake: 1 });
const reverse = car.getTelemetry().speed;
check('marche arrière', reverse < -8 && reverse > -45, `${reverse.toFixed(1)} km/h`);

// 3bis. Virage à haute vitesse
car.reset(0, car.chassisHeight + 0.15, 0, 0);
simulate(8, { throttle: 1 });
simulate(2.5, { throttle: 0.6, steer: -1 });
const upTurn = car.body.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
check('virage à haute vitesse stable', upTurn.y > 0.6 && car.body.position.y < car.chassisHeight + 1, `up.y=${upTurn.y.toFixed(2)} y=${car.body.position.y.toFixed(2)}`);

// 4. Direction
car.reset(0, car.chassisHeight + 0.15, 0, 0);
simulate(2.5, { throttle: 1, steer: 1 });
const euler = new CANNON.Vec3();
car.body.quaternion.toEuler(euler);
const yaw = euler.y;
check('la voiture tourne', Math.abs(yaw) > 0.35, `lacet=${yaw.toFixed(2)} rad`);
const up = car.body.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
check('pas de tonneau', up.y > 0.6, `normale verticale=${up.y.toFixed(2)}`);

// 5. Pluie : adhérence réduite mais toujours pilotable
car.reset(0, car.chassisHeight + 0.15, 0, 0);
car.setSurface(0.65);
simulate(4, { throttle: 1 });
check('conduite sous la pluie', car.getTelemetry().speedKmh > 45, `${car.getTelemetry().speedKmh.toFixed(0)} km/h`);

console.log(`\n${failures === 0 ? 'Physique OK' : failures + ' échec(s)'} · ${(performance.now() - startedAt).toFixed(0)} ms`);
process.exitCode = failures === 0 ? 0 : 1;

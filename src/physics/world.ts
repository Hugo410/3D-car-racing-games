import * as CANNON from 'cannon-es';

/** Monde physique partagé par la course (gravité, broadphase, matériaux). */
export function createWorld(): CANNON.World {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.allowSleep = false;
  world.defaultContactMaterial.friction = 0.35;
  world.defaultContactMaterial.restitution = 0.08;
  (world.solver as CANNON.GSSolver).iterations = 12;
  return world;
}

/**
 * Sol : une grande boîte statique plutôt qu'un Plane infini, car le raycast
 * des roues de CANNON.RaycastVehicle manque le Plane selon la position (AABB
 * en demi-espace). La surface est à y = 0.
 */
export function addGroundBody(world: CANNON.World) {
  const ground = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Box(new CANNON.Vec3(4000, 2, 4000)),
    position: new CANNON.Vec3(0, -2, 0),
  });
  world.addBody(ground);
  return ground;
}

/** Mur statique utilisé pour border la piste (boîtes alignées sur la tangente). */
export function addWall(world: CANNON.World, x: number, z: number, yaw: number, length: number, height = 1.8) {
  const body = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Box(new CANNON.Vec3(0.6, height / 2, length / 2)),
    position: new CANNON.Vec3(x, height / 2, z),
  });
  body.quaternion.setFromEuler(0, yaw, 0);
  world.addBody(body);
  return body;
}

/** Corps cinématique des adversaires : ils sont poussés par la piste, pas par la gravité. */
export function addKinematicBox(world: CANNON.World, halfExtents: CANNON.Vec3) {
  const body = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, shape: new CANNON.Box(halfExtents) });
  body.collisionResponse = true;
  world.addBody(body);
  return body;
}

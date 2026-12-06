import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { AfterimagePass } from 'three/examples/jsm/postprocessing/AfterimagePass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CARS, defaultUpgrades, getCar, type Upgrades } from '../data/cars';
import { getTrack } from '../data/tracks';
import type { RaceConfig, CarSetup, Quality, Settings } from '../state/store';
import { buildTrack, type BuiltTrack } from '../engine/track';
import { SkySystem } from '../engine/sky';
import { WeatherSystem } from '../engine/weather';
import { createWorld, addGroundBody, addWall } from '../physics/world';
import { CarPhysics, emptyInput, type CarInput } from '../physics/carPhysics';
import { PlayerCar } from './playerCar';
import { AICar } from './ai';
import { CameraRig, type CameraMode } from './cameraRig';
import { ParticleField } from './particles';
import { audio } from '../audio/audio';

export interface RaceHud {
  speed: number;
  rpm: number;
  gear: number;
  position: number;
  total: number;
  time: number;
  lapTime: number;
  bestLap: number;
  lap: number;
  laps: number;
  damage: number;
  boost: number;
  slip: number;
  countdown: number;
  camMode: CameraMode;
  paused: boolean;
  finished: boolean;
  wrongWay: boolean;
  timeOfDay: number;
  night: number;
  map: {
    outline: Array<[number, number]>;
    player: [number, number];
    ai: Array<[number, number]>;
  };
}

export interface RaceResultData {
  position: number;
  totalTime: number;
  bestLap: number;
  laps: number;
  finished: boolean;
}

export interface RaceCallbacks {
  onHud: (hud: RaceHud) => void;
  onPause: (paused: boolean) => void;
  onFinish: (result: RaceResultData) => void;
}

const KEY_STEER_LEFT = new Set(['KeyA', 'KeyQ', 'ArrowLeft']);
const KEY_STEER_RIGHT = new Set(['KeyD', 'ArrowRight']);
const KEY_THROTTLE = new Set(['KeyW', 'KeyZ', 'ArrowUp']);
const KEY_BRAKE = new Set(['KeyS', 'ArrowDown']);

/** Moteur de course : rendu, physique, IA, caméra, audio et chronométrage. */
export class RaceEngine {
  private readonly container: HTMLElement;
  private readonly config: RaceConfig;
  private readonly callbacks: RaceCallbacks;
  private readonly settings: Settings;
  private readonly track: BuiltTrack;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private afterimage: AfterimagePass | null = null;
  private readonly world: CANNON.World;
  private readonly sky: SkySystem;
  private readonly weather: WeatherSystem;
  private readonly physics: CarPhysics;
  private readonly player: PlayerCar;
  private readonly ais: AICar[] = [];
  private readonly rig: CameraRig;
  private readonly smoke: ParticleField;
  private readonly sparks: ParticleField;
  private readonly quality: Quality;
  private readonly minimap: Array<[number, number]>;
  private readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number };

  private keys = new Set<string>();
  private raf = 0;
  private last = performance.now();
  private paused = false;
  private finished = false;
  private disposed = false;
  private countdown = 3.6;
  private raceTime = 0;
  private lapStart = 0;
  private bestLap = 0;
  private lapsDone = 0;
  private progress = 0;
  private prevProgress = 0;
  private lastIndex = 0;
  private position = 1;
  private timeOfDay: number;
  private night = 0;
  private skyTimer = 0;
  private hudTimer = 0;
  private shake = 0;
  private flipTimer = 0;
  private wrongWay = false;
  private collisionCooldown = 0;
  private lastFrame = 0;
  private lastRaw = performance.now();
  private cachedInput: CarInput = emptyInput();
  private lastHud: RaceHud | null = null;

  constructor(container: HTMLElement, config: RaceConfig, setup: CarSetup, upgrades: Upgrades, settings: Settings, callbacks: RaceCallbacks) {
    this.container = container;
    this.config = config;
    this.callbacks = callbacks;
    this.settings = settings;
    this.quality = settings.quality;
    this.timeOfDay = config.timeOfDay;
    const spec = getTrack(config.trackId);
    this.track = buildTrack(spec, settings.quality);
    this.scene.add(this.track.group);

    this.renderer = new THREE.WebGLRenderer({
      antialias: settings.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.quality === 'high' ? 2 : settings.quality === 'medium' ? 1.4 : 1));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = settings.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Sans environment map, les matériaux métalliques (carrosserie) rendent noirs.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.06).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(62, (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight), 0.4, 7000);
    this.rig = new CameraRig(this.camera);

    this.sky = new SkySystem(this.scene, settings.quality);
    this.weather = new WeatherSystem(this.scene, settings.quality);
    this.weather.setWeather(config.weather, this.scene);
    this.sky.setOvercast(config.weather === 'rain' ? 0.8 : config.weather === 'fog' ? 0.55 : 0);
    this.sky.setTime(this.timeOfDay);

    this.world = createWorld();
    addGroundBody(this.world);
    for (const wall of this.track.walls) addWall(this.world, wall.x, wall.z, wall.yaw, wall.length);

    this.physics = new CarPhysics(this.world, config.carId, upgrades ?? defaultUpgrades());
    this.physics.setSurface(this.weather.grip);
    this.player = new PlayerCar(this.scene, getCar(config.carId), setup, settings.quality, this.physics);

    // Grille de départ : les adversaires devant, le joueur dernier.
    const opponents = config.mode === 'free' || config.mode === 'timeattack' ? 0 : config.opponents;
    const aiCars = CARS.filter((c) => c.id !== config.carId);
    const playerTop = getCar(config.carId).topSpeed;
    const carIndex = CARS.findIndex((c) => c.id === config.carId);
    for (let i = 0; i < opponents; i++) {
      const aiSpec = aiCars[(carIndex + i * 5) % aiCars.length];
      const aiSetup: CarSetup = { paint: aiSpec.color, wheels: i % 4, glass: 0, spoiler: i % 3 };
      const skill = 0.45 + ((i % 5) * 0.11 + (config.mode === 'career' ? 0.12 : 0));
      const ai = new AICar(
        this.scene,
        this.world,
        this.track,
        aiSpec,
        aiSetup,
        settings.quality,
        0.012 + i * 0.0065,
        Math.min(0.98, skill),
        i % 2 === 0 ? -0.45 : 0.45,
        playerTop / 3.6,
      );
      this.ais.push(ai);
    }

    const playerU = 0.012 + opponents * 0.0065;
    const startPoint = this.track.curve.getPointAt(playerU);
    const startTangent = this.track.curve.getTangentAt(playerU);
    const startYaw = Math.atan2(-startTangent.x, -startTangent.z);
    this.physics.reset(startPoint.x, this.physics.chassisHeight + 0.25, startPoint.z, startYaw);
    this.progress = playerU;
    this.prevProgress = playerU;
    this.player.update(0.016, this.physics.getTelemetry(), 0);
    this.rig.update(0.016, this.player.root.position, this.player.root.quaternion, 0, 0, true);

    this.smoke = new ParticleField(this.scene, { count: 220, color: 0xd8dde4, size: 1.7, opacity: 0.34, gravity: 1.6, life: 1.1 });
    this.sparks = new ParticleField(this.scene, { count: 120, color: 0xffa63d, size: 0.28, opacity: 0.9, gravity: -16, life: 0.6 });

    this.bounds = this.computeBounds();
    this.minimap = this.track.minimap;
    this.setupPostprocessing();
    this.bindEvents();
    audio.ensure();
    audio.startEngine();
    audio.setMusic(false);
    this.armCollisions();
    this.callbacks.onPause(false);
    this.last = performance.now();
    this.loop();
  }

  private computeBounds() {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of this.track.points) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    return { minX, maxX, minZ, maxZ };
  }

  private normalize(x: number, z: number): [number, number] {
    const { minX, maxX, minZ, maxZ } = this.bounds;
    return [0.08 + ((x - minX) / (maxX - minX || 1)) * 0.84, 0.08 + ((z - minZ) / (maxZ - minZ || 1)) * 0.84];
  }

  private setupPostprocessing() {
    if (this.quality !== 'high') return;
    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(this.scene, this.camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.32, 0.7, 0.86);
    composer.addPass(bloom);
    let afterimage: AfterimagePass | null = null;
    if (this.settings.motionBlur) {
      afterimage = new AfterimagePass(0.62);
      afterimage.enabled = true;
      composer.addPass(afterimage);
    }
    composer.addPass(new OutputPass());
    this.composer = composer;
    this.afterimage = afterimage;
    composer.setSize(window.innerWidth, window.innerHeight);
  }

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('blur', this.onBlur);
  }

  private onBlur = () => {
    this.keys.clear();
    if (!this.paused && !this.finished) this.setPaused(true);
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    this.keys.add(e.code);
    if (e.code === 'Escape' && !this.finished) {
      this.setPaused(!this.paused);
    }
    if (e.code === 'KeyC') this.rig.cycle(1);
    if (e.code === 'KeyR') this.respawn();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private readInput(): CarInput {
    const gamepads = navigator.getGamepads?.() ?? [];
    const pad = gamepads[0];
    let steer = 0;
    let throttle = 0;
    let brake = 0;
    let handbrake = false;
    let boost = false;

    for (const key of this.keys) {
      if (KEY_STEER_LEFT.has(key)) steer += 1;
      if (KEY_STEER_RIGHT.has(key)) steer -= 1;
      if (KEY_THROTTLE.has(key)) throttle = 1;
      if (KEY_BRAKE.has(key)) brake = 1;
      if (key === 'Space') handbrake = true;
      if (key === 'ShiftLeft' || key === 'ShiftRight') boost = true;
    }

    if (pad) {
      const axis = pad.axes[0] ?? 0;
      if (Math.abs(axis) > 0.12) steer = -axis;
      const rt = pad.buttons[7]?.value ?? 0;
      const lt = pad.buttons[6]?.value ?? 0;
      if (rt > 0.05) throttle = Math.max(throttle, rt);
      if (lt > 0.05) brake = Math.max(brake, lt);
      if (pad.buttons[0]?.pressed) handbrake = true;
      if (pad.buttons[1]?.pressed) boost = true;
    }
    return { throttle, brake, steer: Math.max(-1, Math.min(1, steer)), handbrake, boost };
  }

  setCamera(mode: CameraMode) {
    this.rig.setMode(mode);
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.callbacks.onPause(paused);
    this.keys.clear();
    this.physics.input = emptyInput();
    if (paused) audio.stopMusic();
    this.last = performance.now();
  }

  private respawn() {
    const u = ((this.progress % 1) + 1) % 1;
    const p = this.track.curve.getPointAt(u);
    const t = this.track.curve.getTangentAt(u);
    const yaw = Math.atan2(-t.x, -t.z);
    this.physics.reset(p.x, this.physics.chassisHeight + 0.3, p.z, yaw);
    this.shake = 0;
    this.flipTimer = 0;
  }

  private updateProgress() {
    const pos = this.physics.body.position;
    const samples = this.track.points.length;
    let best = Infinity;
    let bestIndex = this.lastIndex;
    for (let k = -30; k <= 30; k++) {
      const idx = (this.lastIndex + k + samples) % samples;
      const p = this.track.points[idx];
      const d = (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2;
      if (d < best) {
        best = d;
        bestIndex = idx;
      }
    }
    this.lastIndex = bestIndex;
    this.prevProgress = this.progress;
    this.progress = bestIndex / samples;
    if (this.prevProgress > 0.85 && this.progress < 0.15) {
      this.lapsDone++;
      const lapTime = this.raceTime - this.lapStart;
      this.lapStart = this.raceTime;
      if (lapTime > 5 && (this.bestLap === 0 || lapTime < this.bestLap)) this.bestLap = lapTime;
      if (!this.finished && this.config.laps > 0 && this.lapsDone >= this.config.laps) this.finish(true);
    } else if (this.prevProgress < 0.15 && this.progress > 0.85) {
      this.lapsDone = Math.max(0, this.lapsDone - 1);
    }

    const totals = this.ais.map((a) => a.total);
    const playerTotal = this.lapsDone + this.progress;
    this.position = totals.filter((t) => t > playerTotal).length + 1;

    const tangent = this.track.curve.getTangentAt(Math.min(0.999, this.progress));
    const vel = this.physics.body.velocity;
    this.wrongWay = vel.x * tangent.x + vel.z * tangent.z < -4;
  }

  private finish(finished: boolean) {
    if (this.finished) return;
    this.finished = true;
    this.physics.input = emptyInput();
    const result: RaceResultData = {
      position: finished ? this.position : this.ais.length + 1,
      totalTime: this.raceTime,
      bestLap: this.bestLap,
      laps: this.lapsDone,
      finished,
    };
    this.callbacks.onFinish(result);
  }

  private updateCamera(dt: number) {
    const telemetry = this.physics.getTelemetry();
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.rig.update(dt, this.player.root.position, this.player.root.quaternion, telemetry.speedKmh, this.settings.shake ? this.shake : 0);
  }

  private buildHud(): RaceHud {
    const t = this.physics.getTelemetry();
    return {
      speed: Math.abs(t.speed),
      rpm: t.rpm,
      gear: t.gear,
      position: this.position,
      total: this.ais.length + 1,
      time: this.raceTime,
      lapTime: this.raceTime - this.lapStart,
      bestLap: this.bestLap,
      lap: Math.min(this.config.laps || 99, this.lapsDone + 1),
      laps: this.config.laps,
      damage: t.damage,
      boost: t.boost,
      slip: t.slip,
      countdown: Math.max(0, this.countdown),
      camMode: this.rig.mode,
      paused: this.paused,
      finished: this.finished,
      wrongWay: this.wrongWay,
      timeOfDay: this.timeOfDay,
      night: this.night,
      map: {
        outline: this.minimap,
        player: this.normalize(this.physics.body.position.x, this.physics.body.position.z),
        ai: this.ais.map((ai) => this.normalize(ai.root.position.x, ai.root.position.z)),
      },
    };
  }

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.paused) {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Le compte à rebours doit être en temps réel, même si le rendu est lent.
    const rawDt = Math.min(0.5, (now - this.lastRaw) / 1000);
    this.lastRaw = now;
    if (this.countdown > 0) this.countdown -= rawDt;
    const racing = this.countdown <= 0 && !this.finished;
    if (racing) this.raceTime += dt;

    const input = racing ? this.readInput() : emptyInput();
    this.cachedInput = input;
    this.physics.input = input;
    this.physics.setSurface(this.weather.grip);
    this.physics.updateControls(dt);
    for (const ai of this.ais) ai.update(this.countdown > 0 || this.finished ? 0 : dt, this.track);
    this.world.step(1 / 60, dt, 3);

    if (racing) this.updateProgress();

    const telemetry = this.physics.getTelemetry();
    this.skyTimer += dt;
    if (this.skyTimer > 0.4) {
      this.skyTimer = 0;
      this.timeOfDay = (this.timeOfDay + 0.008) % 24;
      const cycles = this.sky.setTime(this.timeOfDay);
      this.night = cycles.night;
      // Le brouillard suit la couleur de l'horizon pour éviter un liseré blanc la nuit.
      if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.color.copy(this.sky.fogColor);
    }

    this.player.update(dt, telemetry, this.night);
    this.sky.update(dt, this.physics.body.position as unknown as THREE.Vector3);
    this.weather.update(dt, this.camera);
    this.updateCamera(dt);

    // fumée de pneus et étincelles
    if (input.handbrake || telemetry.slip > 0.24) {
      const back = new THREE.Vector3(0, 0, 1.6).applyQuaternion(this.player.root.quaternion).add(this.player.root.position);
      back.y = 0.2;
      this.smoke.spawn(back, 2, 1.8, 0.6);
    }
    if (this.shake > 0.35) {
      this.sparks.spawn(this.player.root.position.clone().setY(0.5), 3, 1.2, 2);
    }
    this.smoke.update(dt);
    this.sparks.update(dt);

    // retournement / chute
    const up = this.physics.body.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
    if (up.y < 0.25 || this.physics.body.position.y < -2) this.flipTimer += dt;
    else this.flipTimer = 0;
    if (this.flipTimer > 1.6 && !this.finished) this.respawn();

    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    audio.updateEngine(telemetry.rpm, input.throttle, telemetry.speedKmh, telemetry.slip, racing);

    if (this.afterimage) this.afterimage.enabled = this.settings.motionBlur && telemetry.speedKmh > 60;
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer > 0.055) {
      this.hudTimer = 0;
      this.lastHud = this.buildHud();
      this.callbacks.onHud(this.lastHud);
    }
  };

  private onCollision = (event: any) => {
    if (this.collisionCooldown > 0) return;
    const impact = Math.abs(event.contact.getImpactVelocityAlongNormal());
    if (impact < 4) return;
    this.physics.addDamage(Math.min(30, (impact - 3) * 1.5));
    this.shake = Math.min(1, impact / 18);
    this.collisionCooldown = 0.18;
    audio.impact(Math.min(1, impact / 25));
  };

  /** À appeler une fois le constructeur terminé (le listener dépend de this). */
  armCollisions() {
    this.physics.body.addEventListener('collide', this.onCollision as never);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('blur', this.onBlur);
    this.physics.body.removeEventListener('collide', this.onCollision as never);
    audio.stopEngine();
    for (const ai of this.ais) ai.dispose(this.scene, this.world);
    this.player.dispose(this.scene);
    this.smoke.dispose();
    this.sparks.dispose();
    this.sky.dispose();
    this.weather.dispose();
    this.track.dispose();
    this.composer?.dispose?.();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.lastHud = null;
    void this.cachedInput;
    void this.lastFrame;
    void this.callbacks;
  }
}

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CarSpec } from '../data/cars';
import type { CarSetup, Quality } from '../state/store';
import { buildCarModel, disposeCarModel, type CarModel } from './carModel';

export interface StudioOptions {
  /** Caméra orbitale contrôlable (garage) ou cinématique (menu). */
  mode: 'showcase' | 'garage';
  quality: Quality;
}

/**
 * Scène de présentation : sol réflectif, éclairage studio, voiture tournante.
 * Utilisée par le menu principal, le garage et la sélection de course.
 */
export class StudioScene {
  private readonly container: HTMLElement;
  private readonly options: StudioOptions;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls | null = null;
  private readonly carHolder = new THREE.Group();
  private model: CarModel | null = null;
  private raf = 0;
  private angle = 0;
  private disposed = false;
  private last = performance.now();
  private readonly floor: THREE.Mesh;
  private readonly ring: THREE.Mesh;

  constructor(container: HTMLElement, options: StudioOptions) {
    this.container = container;
    this.options = options;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, options.quality === 'high' ? 2 : 1.3));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = options.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x07080b);
    this.scene.fog = new THREE.FogExp2(0x07080b, 0.022);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.05).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    this.camera.position.set(5.4, 2.4, 7.2);

    this.floor = new THREE.Mesh(
      new THREE.CircleGeometry(26, 64),
      new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.16, metalness: 0.9 }),
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(5.6, 0.025, 8, 120),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.02;
    this.scene.add(this.ring);

    const grid = new THREE.GridHelper(60, 60, 0x1b212a, 0x11151b);
    grid.position.y = -0.01;
    this.scene.add(grid);

    this.scene.add(new THREE.HemisphereLight(0x9dc4ff, 0x0a0c10, 0.55));

    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(6, 9, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 40;
    key.shadow.camera.left = -10;
    key.shadow.camera.right = 10;
    key.shadow.camera.top = 10;
    key.shadow.camera.bottom = -10;
    key.shadow.bias = -0.0008;
    this.scene.add(key);

    const rimA = new THREE.SpotLight(0x4d8cff, 240, 40, 0.7, 0.6, 1.6);
    rimA.position.set(-9, 6, -7);
    rimA.target.position.set(0, 0.6, 0);
    this.scene.add(rimA, rimA.target);

    const rimB = new THREE.SpotLight(0xff6a2a, 180, 40, 0.8, 0.7, 1.6);
    rimB.position.set(9, 4.5, -4);
    rimB.target.position.set(0, 0.6, 0);
    this.scene.add(rimB, rimB.target);

    this.scene.add(this.carHolder);

    if (options.mode === 'garage') {
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.target.set(0, 0.75, 0);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.minDistance = 4.2;
      this.controls.maxDistance = 14;
      this.controls.maxPolarAngle = Math.PI / 2.05;
      this.controls.enablePan = false;
      this.controls.update();
    }

    this.resize();
    window.addEventListener('resize', this.resize);
    this.loop();
  }

  setCar(spec: CarSpec, setup: CarSetup) {
    if (this.model) {
      this.carHolder.remove(this.model.group);
      disposeCarModel(this.model);
    }
    this.model = buildCarModel(spec, setup, this.options.quality);
    this.model.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.carHolder.add(this.model.group);
  }

  private resize = () => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.resize();

    if (this.options.mode === 'showcase') {
      this.angle += dt * 0.18;
      const radius = 8.4;
      this.camera.position.set(Math.cos(this.angle) * radius, 2.2 + Math.sin(this.angle * 0.7) * 0.7, Math.sin(this.angle) * radius);
      this.camera.lookAt(0, 0.85, 0);
      this.ring.rotation.z += dt * 0.12;
    } else {
      this.controls?.update();
    }
    this.carHolder.position.y = Math.sin(now * 0.0004) * 0.01;
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    this.controls?.dispose();
    if (this.model) disposeCarModel(this.model);
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const mat = o.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat.dispose();
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

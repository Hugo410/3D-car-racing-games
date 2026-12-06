import * as THREE from 'three';
import { cloudTexture } from './textures';
import type { Quality } from '../state/store';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const COLORS = {
  nightTop: new THREE.Color(0x04060d),
  nightBottom: new THREE.Color(0x0c1420),
  duskTop: new THREE.Color(0x27304f),
  duskBottom: new THREE.Color(0xff7a3c),
  dayTop: new THREE.Color(0x2b72c0),
  dayBottom: new THREE.Color(0xc2e0f6),
};

/**
 * Ciel procédural, soleil/lune directionnels, étoiles et nuages.
 * `setTime` prend une heure (0-24) et pilote lumières, brouillard et ciel.
 */
export class SkySystem {
  readonly group = new THREE.Group();
  readonly sun: THREE.DirectionalLight;
  readonly moonLight: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly ambient: THREE.AmbientLight;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly dome: THREE.Mesh;
  private readonly stars: THREE.Points;
  private readonly cloudGroup = new THREE.Group();
  private readonly moon: THREE.Mesh;
  private readonly moonGlow: THREE.Sprite;
  private readonly sunDir = new THREE.Vector3(0, 1, 0);
  private time = 12;
  overcast = 0;

  constructor(scene: THREE.Scene, quality: Quality) {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: COLORS.dayTop.clone() },
        bottomColor: { value: COLORS.dayBottom.clone() },
        sunColor: { value: new THREE.Color(0xfff6df) },
        sunDir: { value: new THREE.Vector3(0, 1, 0) },
        sunIntensity: { value: 1 },
        offset: { value: 12 },
        exponent: { value: 0.8 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = normalize(world.xyz);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform vec3 sunColor;
        uniform vec3 sunDir;
        uniform float sunIntensity;
        uniform float offset;
        uniform float exponent;
        varying vec3 vWorld;
        void main() {
          float h = normalize(vWorld + vec3(0.0, offset, 0.0)).y;
          vec3 base = mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0));
          float d = max(dot(normalize(vWorld), normalize(sunDir)), 0.0);
          vec3 glow = sunColor * (pow(d, 90.0) * 2.2 + pow(d, 8.0) * 0.28) * sunIntensity;
          gl_FragColor = vec4(base + glow, 1.0);
        }
      `,
    });

    this.dome = new THREE.Mesh(new THREE.SphereGeometry(5200, 32, 20), this.skyMat);
    this.dome.frustumCulled = false;
    this.group.add(this.dome);

    const starCount = quality === 'low' ? 600 : 1800;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.95);
      const r = 4600;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xdfe9ff, size: 3, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.group.add(this.stars);

    const cloudCount = quality === 'low' ? 8 : 20;
    const cloudTex = cloudTexture();
    for (let i = 0; i < cloudCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.25 + Math.random() * 0.2,
        depthWrite: false,
        color: 0xffffff,
      });
      const sprite = new THREE.Sprite(mat);
      const angle = Math.random() * Math.PI * 2;
      const dist = 900 + Math.random() * 1500;
      sprite.position.set(Math.cos(angle) * dist, 380 + Math.random() * 420, Math.sin(angle) * dist);
      const scale = 500 + Math.random() * 700;
      sprite.scale.set(scale, scale * 0.42, 1);
      this.cloudGroup.add(sprite);
    }
    this.group.add(this.cloudGroup);

    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(110, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xe8eefc }),
    );
    this.group.add(this.moon);
    this.moonGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: cloudTexture(), color: 0x9fb6e0, transparent: true, opacity: 0.4, depthWrite: false }),
    );
    this.moonGlow.scale.set(700, 700, 1);
    this.group.add(this.moonGlow);

    this.sun = new THREE.DirectionalLight(0xfff3dd, 2.4);
    this.sun.castShadow = quality !== 'low';
    const shadowSize = quality === 'high' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 600;
    const extent = 130;
    this.sun.shadow.camera.left = -extent;
    this.sun.shadow.camera.right = extent;
    this.sun.shadow.camera.top = extent;
    this.sun.shadow.camera.bottom = -extent;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.group.add(this.sun);
    this.group.add(this.sun.target);

    this.moonLight = new THREE.DirectionalLight(0x9fb8ff, 0);
    this.group.add(this.moonLight);

    this.hemi = new THREE.HemisphereLight(0xbcd6ff, 0x3a4030, 0.85);
    this.group.add(this.hemi);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.12);
    this.group.add(this.ambient);

    scene.add(this.group);
    this.setTime(12);
  }

  setTime(hours: number) {
    this.time = ((hours % 24) + 24) % 24;
    const t = this.time;
    const elevation = Math.sin(((t - 6) / 12) * Math.PI);
    const azimuth = (t / 24) * Math.PI * 2 + Math.PI * 0.25;
    this.sunDir.set(Math.cos(azimuth) * Math.cos(elevation * 1.2), elevation, Math.sin(azimuth) * Math.cos(elevation * 1.2)).normalize();

    const night = 1 - smooth(-0.18, 0.06, elevation);
    const dusk = smooth(-0.12, 0.1, elevation) * (1 - smooth(0.12, 0.45, elevation));
    const day = smooth(0.02, 0.42, elevation);

    const top = COLORS.nightTop.clone().lerp(COLORS.duskTop, Math.max(dusk, day * 0.9)).lerp(COLORS.dayTop, day);
    const bottom = COLORS.nightBottom.clone().lerp(COLORS.duskBottom, Math.max(dusk, day * 0.55)).lerp(COLORS.dayBottom, day);
    if (this.overcast > 0) {
      const gray = new THREE.Color(0x5d6673).lerp(new THREE.Color(0x39414c), night);
      top.lerp(gray, this.overcast * 0.85);
      bottom.lerp(gray, this.overcast * 0.75);
    }
    this.skyMat.uniforms.topColor.value.copy(top);
    this.skyMat.uniforms.bottomColor.value.copy(bottom);
    this.skyMat.uniforms.sunDir.value.copy(this.sunDir);
    this.skyMat.uniforms.sunColor.value.set(day > 0.4 ? 0xfff3d6 : 0xff9a52);
    this.skyMat.uniforms.sunIntensity.value = Math.max(0, elevation) * (1 - this.overcast * 0.8);

    this.sun.position.copy(this.sunDir).multiplyScalar(320);
    this.sun.color.set(day > 0.35 ? 0xfff4e2 : 0xffa465);
    this.sun.intensity = Math.max(0, elevation) * 2.9 * (1 - this.overcast * 0.55) + 0.02;
    this.hemi.intensity = lerp(0.2, 1.0, day) * (1 - this.overcast * 0.2) + night * 0.22;
    this.hemi.color.set(day > 0.3 ? 0xc7dcff : 0x4a5f8a);
    this.ambient.intensity = lerp(0.07, 0.16, day) + night * 0.1;

    (this.stars.material as THREE.PointsMaterial).opacity = night * (1 - this.overcast * 0.9);
    this.cloudGroup.children.forEach((c) => {
      const mat = (c as THREE.Sprite).material as THREE.SpriteMaterial;
      mat.color.set(day > 0.3 ? 0xffffff : 0x2a3346);
      mat.opacity = 0.18 + day * 0.22;
    });

    const moonDir = this.sunDir.clone().negate();
    this.moonLight.position.copy(moonDir).multiplyScalar(200);
    this.moonLight.intensity = night * 0.7 * (1 - this.overcast * 0.5);
    this.moon.position.copy(moonDir).multiplyScalar(3800);
    this.moonGlow.position.copy(this.moon.position);
    this.moon.visible = night > 0.25;
    this.moonGlow.visible = night > 0.25;
    (this.moon.material as THREE.MeshBasicMaterial).opacity = night;
    (this.moon.material as THREE.MeshBasicMaterial).transparent = true;
    (this.moonGlow.material as THREE.SpriteMaterial).opacity = night * 0.35 * (1 - this.overcast);

    this.dome.position.set(0, -400, 0);
    return { day, night, dusk };
  }

  setOvercast(v: number) {
    this.overcast = v;
    this.setTime(this.time);
  }

  get fogColor(): THREE.Color {
    return this.skyMat.uniforms.bottomColor.value as THREE.Color;
  }

  update(dt: number, focus: THREE.Vector3) {
    this.group.position.set(focus.x, 0, focus.z);
    this.sun.position.set(focus.x + this.sunDir.x * 300, this.sunDir.y * 300 + 20, focus.z + this.sunDir.z * 300);
    this.sun.target.position.set(focus.x, 0, focus.z);
    this.sun.target.updateMatrixWorld();
    this.cloudGroup.rotation.y += dt * 0.004;
  }

  dispose() {
    this.group.parent?.remove(this.group);
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const m = o.material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m.dispose();
      }
    });
  }
}

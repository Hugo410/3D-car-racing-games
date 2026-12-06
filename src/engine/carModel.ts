import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { BodyStyle, CarSpec } from '../data/cars';
import type { CarSetup, Quality } from '../state/store';

export const PAINTS = [
  { name: 'Rouge', color: 0xc8161c },
  { name: 'Bleu nuit', color: 0x14336b },
  { name: 'Argent', color: 0xc9ced6 },
  { name: 'Noir', color: 0x0d0f12 },
  { name: 'Blanc', color: 0xf1f3f6 },
  { name: 'Orange', color: 0xe5641c },
  { name: 'Vert', color: 0x12603f },
  { name: 'Jaune', color: 0xe8c018 },
  { name: 'Violet', color: 0x4b1f6f },
  { name: 'Bleu ciel', color: 0x35a7d8 },
  { name: 'Bronze', color: 0x8a6236 },
  { name: 'Turquoise', color: 0x18b3a4 },
];

export const GLASS_TINTS = [
  { name: 'Clair', color: 0x86b3cd, opacity: 0.5 },
  { name: 'Fumé', color: 0x181d22, opacity: 0.72 },
  { name: 'Vert', color: 0x1e5c43, opacity: 0.5 },
  { name: 'Violet', color: 0x40205c, opacity: 0.5 },
];

export const RIM_STYLES = ['Sport', 'Tissée', 'Turbine', 'Classique'];
export const SPOILERS = ['Aucun', 'Lame', 'Aileron GT', 'Aileron large'];
const RIM_COLORS = [0xd7dbe2, 0x3a3f46, 0xb98a52, 0xe8ecf2];

export interface CarModel {
  group: THREE.Group;
  wheels: THREE.Group[];
  spinners: THREE.Group[];
  wheelRadius: number;
  wheelbase: number;
  wheelX: number;
  materials: THREE.Material[];
}

interface Profile {
  bodyH: number;
  cabinH: number;
  cabinLen: number;
  cabinZ: number;
  cabinW: number;
  clearance: number;
  wheelWidth: number;
  roof: boolean;
}

const PROFILES: Record<BodyStyle, Profile> = {
  hatch: { bodyH: 0.32, cabinH: 0.31, cabinLen: 0.58, cabinZ: 0.13, cabinW: 0.84, clearance: 0.13, wheelWidth: 0.24, roof: true },
  sedan: { bodyH: 0.3, cabinH: 0.29, cabinLen: 0.54, cabinZ: 0.09, cabinW: 0.84, clearance: 0.13, wheelWidth: 0.25, roof: true },
  roadster: { bodyH: 0.3, cabinH: 0.22, cabinLen: 0.42, cabinZ: 0.14, cabinW: 0.78, clearance: 0.11, wheelWidth: 0.27, roof: false },
  suv: { bodyH: 0.34, cabinH: 0.33, cabinLen: 0.62, cabinZ: 0.08, cabinW: 0.88, clearance: 0.19, wheelWidth: 0.3, roof: true },
  truck: { bodyH: 0.37, cabinH: 0.33, cabinLen: 0.48, cabinZ: 0.06, cabinW: 0.9, clearance: 0.21, wheelWidth: 0.32, roof: true },
  muscle: { bodyH: 0.31, cabinH: 0.24, cabinLen: 0.5, cabinZ: 0.12, cabinW: 0.82, clearance: 0.12, wheelWidth: 0.3, roof: true },
  gt: { bodyH: 0.28, cabinH: 0.23, cabinLen: 0.45, cabinZ: 0.1, cabinW: 0.8, clearance: 0.1, wheelWidth: 0.28, roof: true },
  rally: { bodyH: 0.32, cabinH: 0.28, cabinLen: 0.53, cabinZ: 0.08, cabinW: 0.84, clearance: 0.16, wheelWidth: 0.27, roof: true },
  super: { bodyH: 0.26, cabinH: 0.22, cabinLen: 0.42, cabinZ: 0.08, cabinW: 0.76, clearance: 0.09, wheelWidth: 0.3, roof: true },
  hyper: { bodyH: 0.24, cabinH: 0.2, cabinLen: 0.38, cabinZ: 0.06, cabinW: 0.72, clearance: 0.08, wheelWidth: 0.32, roof: true },
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function rounded(w: number, h: number, d: number, radius = 0.06) {
  return new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.2, h / 2.2, d / 2.2));
}

/** Rétrécit le haut d'une géométrie pour donner un habitacle fuselé. */
function taper(geo: THREE.BufferGeometry, sx: number, sz: number) {
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0) {
      pos.setX(i, pos.getX(i) * sx);
      pos.setZ(i, pos.getZ(i) * sz);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function wheel(radius: number, width: number, style: number, detail: boolean, materials: THREE.Material[]) {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);

  const rubber = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.92, metalness: 0.02 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: RIM_COLORS[style % RIM_COLORS.length],
    metalness: 0.95,
    roughness: 0.24,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24272c, metalness: 0.6, roughness: 0.45 });
  materials.push(rubber, rimMat, dark);

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, detail ? 24 : 12, 1);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, rubber);
  tire.castShadow = true;
  spin.add(tire);

  const rimGeo = new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 1.01, detail ? 20 : 12);
  rimGeo.rotateZ(Math.PI / 2);
  spin.add(new THREE.Mesh(rimGeo, rimMat));

  const discGeo = new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width * 1.06, 16);
  discGeo.rotateZ(Math.PI / 2);
  spin.add(new THREE.Mesh(discGeo, dark));

  const spokes = style === 1 ? 10 : style === 2 ? 6 : 5;
  for (let i = 0; i < spokes; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(width * 1.04, radius * 1.2, style === 1 ? 0.035 : 0.06), rimMat);
    spoke.rotation.x = (i / spokes) * Math.PI * 2;
    spoke.position.x = 0;
    spin.add(spoke);
  }

  if (style === 3) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, width * 1.08, 14), rimMat);
    cap.geometry.rotateZ(Math.PI / 2);
    spin.add(cap);
  }
  return { pivot, spin };
}

/**
 * Construit une voiture 3D complète à partir de sa fiche technique.
 * Le véhicule fait face à -Z (convention three.js) et son origine est au sol.
 */
export function buildCarModel(spec: CarSpec, setup: CarSetup, quality: Quality): CarModel {
  const detail = quality !== 'low';
  const group = new THREE.Group();
  const wheels: THREE.Group[] = [];
  const spinners: THREE.Group[] = [];
  const materials: THREE.Material[] = [];
  const profile = PROFILES[spec.style];

  const L = spec.length;
  const W = spec.width;
  const H = spec.height;
  const radius = clamp(H * 0.225, 0.3, 0.46);
  const wheelbase = L * 0.6;
  const wheelX = W * 0.485;
  const bodyH = H * profile.bodyH;
  const bodyBottom = clamp(H * profile.clearance, 0.1, 0.45);
  const bodyY = bodyBottom + bodyH / 2;
  const bodyTop = bodyBottom + bodyH;

  const paint = new THREE.MeshPhysicalMaterial({
    color: setup.paint,
    metalness: 0.25,
    roughness: 0.34,
    clearcoat: 0.5,
    clearcoatRoughness: 0.1,
    envMapIntensity: 0.55,
  });
  const trim = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.55, metalness: 0.5 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.35, metalness: 0.7 });
  const glassTint = GLASS_TINTS[setup.glass % GLASS_TINTS.length];
  const glass = new THREE.MeshPhysicalMaterial({
    color: glassTint.color,
    metalness: 0.1,
    roughness: 0.06,
    transparent: true,
    opacity: glassTint.opacity,
    envMapIntensity: 0.8,
    side: THREE.DoubleSide,
  });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xfff5d0, emissive: 0xfff0bd, emissiveIntensity: 1.6, roughness: 0.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x5a0b0b, emissive: 0xff2020, emissiveIntensity: 1.5, roughness: 0.3 });
  materials.push(paint, trim, carbon, glass, headlightMat, tailMat);

  // Caisse principale
  const body = new THREE.Mesh(rounded(W, bodyH, L, 0.1), paint);
  body.position.y = bodyY;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Capot avant plus bas + nez
  const noseLen = L * 0.26;
  const nose = new THREE.Mesh(rounded(W * 0.94, bodyH * 0.55, noseLen, 0.08), paint);
  nose.position.set(0, bodyY + bodyH * 0.22, -L / 2 + noseLen * 0.42);
  nose.rotation.x = -0.07;
  nose.castShadow = true;
  group.add(nose);

  // Habitacle peint, vitres affleurantes
  const cabinLen = L * profile.cabinLen;
  const cabinH = H * profile.cabinH;
  const cabinW = W * profile.cabinW;
  const cabinZ = L * profile.cabinZ;
  const cabinY = bodyTop + cabinH / 2 - 0.03;
  const cabin = new THREE.Mesh(taper(rounded(cabinW, cabinH, cabinLen, 0.12), 0.86, 0.9), paint);
  cabin.position.set(0, cabinY, cabinZ);
  cabin.castShadow = true;
  group.add(cabin);

  const sideWindowGeo = new THREE.BoxGeometry(0.02, cabinH * 0.5, cabinLen * 0.68);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(sideWindowGeo, glass);
    side.position.set(sx * cabinW * 0.435, cabinY + cabinH * 0.04, cabinZ - cabinLen * 0.03);
    side.rotation.z = -sx * 0.09;
    group.add(side);
  }
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.78, cabinH * 0.92, 0.025), glass);
  windshield.position.set(0, cabinY + cabinH * 0.08, cabinZ - cabinLen * 0.42);
  windshield.rotation.x = -0.62;
  group.add(windshield);
  const rearWindow = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.74, cabinH * 0.8, 0.025), glass);
  rearWindow.position.set(0, cabinY + cabinH * 0.06, cabinZ + cabinLen * 0.43);
  rearWindow.rotation.x = 0.5;
  group.add(rearWindow);

  if (profile.roof) {
    const roof = new THREE.Mesh(taper(rounded(cabinW * 0.9, 0.055, cabinLen * 0.8, 0.03), 0.96, 0.96), paint);
    roof.position.set(0, cabinY + cabinH * 0.49, cabinZ + cabinLen * 0.02);
    roof.castShadow = true;
    group.add(roof);
  } else {
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.8, 0.06, cabinLen * 0.7), trim);
    cockpit.position.set(0, cabinY + cabinH * 0.35, cabinZ);
    group.add(cockpit);
  }

  // Ailes au-dessus des roues et pare-chocs
  for (const sx of [-1, 1]) {
    for (const dz of [-1, 1]) {
      const fender = new THREE.Mesh(rounded(W * 0.2, bodyH * 0.5, L * 0.23, 0.08), paint);
      fender.position.set(sx * W * 0.43, radius + bodyH * 0.12, dz * (L * 0.3));
      fender.castShadow = true;
      group.add(fender);
    }
  }
  const frontBumper = new THREE.Mesh(rounded(W * 0.96, bodyH * 0.24, 0.16, 0.05), trim);
  frontBumper.position.set(0, bodyBottom + bodyH * 0.12, -L / 2 + 0.02);
  group.add(frontBumper);
  const rearBumper = new THREE.Mesh(rounded(W * 0.94, bodyH * 0.22, 0.14, 0.05), trim);
  rearBumper.position.set(0, bodyBottom + bodyH * 0.12, L / 2 - 0.01);
  group.add(rearBumper);

  // Bas de caisse, lames et diffuseur
  const skirtGeo = new THREE.BoxGeometry(0.06, H * 0.07, L * 0.5);
  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(skirtGeo, carbon);
    skirt.position.set(sx * (W / 2 - 0.01), bodyBottom + H * 0.02, 0);
    group.add(skirt);
  }
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(W * 0.94, 0.05, 0.34), carbon);
  splitter.position.set(0, bodyBottom * 0.55, -L / 2 + 0.12);
  group.add(splitter);
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(W * 0.86, 0.1, 0.28), carbon);
  diffuser.position.set(0, bodyBottom * 0.7, L / 2 - 0.1);
  group.add(diffuser);

  // Optiques
  const lightGeo = new THREE.BoxGeometry(W * 0.2, H * 0.055, 0.05);
  for (const sx of [-1, 1]) {
    const light = new THREE.Mesh(lightGeo, headlightMat);
    light.position.set(sx * W * 0.31, bodyY + bodyH * 0.24, -L / 2 + 0.035);
    group.add(light);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(W * 0.72, H * 0.035, 0.04), tailMat);
  tail.position.set(0, bodyY + bodyH * 0.22, L / 2 - 0.02);
  group.add(tail);

  // Calandre
  const grille = new THREE.Mesh(new THREE.BoxGeometry(W * 0.42, H * 0.07, 0.04), trim);
  grille.position.set(0, bodyY - bodyH * 0.18, -L / 2 + 0.02);
  group.add(grille);

  if (detail) {
    // Rétroviseurs
    for (const sx of [-1, 1]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.14), paint);
      mirror.position.set(sx * (W / 2 + 0.04), bodyTop + cabinH * 0.28, cabinZ - cabinLen * 0.3);
      group.add(mirror);
    }
    // Échappements
    for (const sx of [-1, 1]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 10), trim);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(sx * W * 0.26, bodyBottom + 0.06, L / 2 + 0.02);
      group.add(pipe);
    }
    if (spec.style === 'rally') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.6, 0.06, 0.06), trim);
      bar.position.set(0, bodyTop + cabinH + 0.04, cabinZ - cabinLen * 0.3);
      group.add(bar);
      for (const sx of [-0.22, 0, 0.22]) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12), headlightMat);
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(sx * W, bodyTop + cabinH + 0.06, cabinZ - cabinLen * 0.3);
        group.add(lamp);
      }
    }
    if (spec.style === 'truck' || spec.style === 'suv') {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.8, 0.05, cabinLen * 0.7), trim);
      rack.position.set(0, bodyTop + cabinH + 0.03, cabinZ);
      group.add(rack);
    }
  }

  // Aileron
  const spoiler = setup.spoiler % SPOILERS.length;
  if (spoiler === 1) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(W * 0.72, 0.05, 0.2), paint);
    lip.position.set(0, bodyTop + 0.05, L / 2 - 0.16);
    lip.rotation.x = -0.12;
    group.add(lip);
  } else if (spoiler >= 2) {
    const wide = spoiler === 3;
    const supportH = wide ? 0.3 : 0.2;
    const wingW = wide ? W * 0.94 : W * 0.78;
    const supportGeo = new THREE.BoxGeometry(0.05, supportH, 0.14);
    for (const sx of [-1, 1]) {
      const support = new THREE.Mesh(supportGeo, carbon);
      support.position.set(sx * wingW * 0.36, bodyTop + supportH / 2, L / 2 - 0.22);
      group.add(support);
    }
    const wing = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.045, wide ? 0.34 : 0.26), carbon);
    wing.position.set(0, bodyTop + supportH, L / 2 - 0.24);
    wing.rotation.x = -0.1;
    wing.castShadow = true;
    group.add(wing);
    if (wide) {
      for (const sx of [-1, 1]) {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.36), carbon);
        plate.position.set(sx * wingW * 0.5, bodyTop + supportH, L / 2 - 0.24);
        group.add(plate);
      }
    }
  }

  // Roues
  const wheelWidth = profile.wheelWidth;
  const positions: Array<[number, number]> = [
    [wheelX, -wheelbase / 2],
    [-wheelX, -wheelbase / 2],
    [wheelX, wheelbase / 2],
    [-wheelX, wheelbase / 2],
  ];
  for (const [x, z] of positions) {
    const w = wheel(radius, wheelWidth, setup.wheels, detail, materials);
    w.pivot.position.set(x, radius, z);
    group.add(w.pivot);
    wheels.push(w.pivot);
    spinners.push(w.spin);
  }

  return { group, wheels, spinners, wheelRadius: radius, wheelbase, wheelX, materials };
}

/** Libère les géométries et matériaux d'un modèle (textures partagées exclues). */
export function disposeCarModel(model: CarModel) {
  model.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) obj.geometry.dispose();
  });
  for (const mat of model.materials) mat.dispose();
}

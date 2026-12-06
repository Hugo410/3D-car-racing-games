import * as THREE from 'three';
import type { TrackSpec } from '../data/tracks';
import type { Quality } from '../state/store';
import { asphaltTexture, checkerTexture, facadeTexture, grassTexture, wetnessOverlay } from './textures';

export interface TrackWall {
  x: number;
  z: number;
  yaw: number;
  length: number;
}

export interface BuiltTrack {
  spec: TrackSpec;
  curve: THREE.CatmullRomCurve3;
  length: number;
  points: THREE.Vector3[];
  normals: THREE.Vector3[];
  walls: TrackWall[];
  minimap: Array<[number, number]>;
  group: THREE.Group;
  dispose: () => void;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Construit le tracé, la route, les barrières et tous les décors du circuit. */
export function buildTrack(spec: TrackSpec, quality: Quality): BuiltTrack {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];

  const controlPoints: THREE.Vector3[] = [];
  const steps = 90;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    let r = spec.baseRadius;
    for (const h of spec.harmonics) r += h.amp * Math.sin(h.freq * a + h.phase);
    controlPoints.push(new THREE.Vector3(Math.cos(a) * r * spec.scaleX, 0, Math.sin(a) * r * spec.scaleZ));
  }
  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.5);
  const trackLength = curve.getLength();

  const sampleCount = quality === 'low' ? 180 : quality === 'medium' ? 260 : 360;
  const points: THREE.Vector3[] = [];
  const normals: THREE.Vector3[] = [];
  const distances: number[] = [0];
  for (let i = 0; i < sampleCount; i++) {
    const u = i / sampleCount;
    const p = curve.getPointAt(u);
    p.y = 0;
    points.push(p);
    const t = curve.getTangentAt(u);
    normals.push(new THREE.Vector3(t.z, 0, -t.x).normalize());
    if (i > 0) distances.push(distances[i - 1] + points[i].distanceTo(points[i - 1]));
  }

  const halfW = spec.width / 2;
  const asphalt = asphaltTexture().clone();
  asphalt.needsUpdate = true;
  asphalt.repeat.set(1, 1);
  textures.push(asphalt);

  const roadMat = new THREE.MeshStandardMaterial({
    map: asphalt,
    color: spec.env === 'city' ? 0x8b9199 : 0x9aa1a9,
    roughness: 0.8,
    metalness: 0.08,
  });
  materials.push(roadMat);

  // ---------------------------------------------------------------- route
  const roadPos: number[] = [];
  const roadUv: number[] = [];
  const roadIdx: number[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const idx = i % sampleCount;
    const p = points[idx];
    const n = normals[idx];
    const d = distances[idx];
    roadPos.push(p.x + n.x * halfW, 0.02, p.z + n.z * halfW);
    roadPos.push(p.x - n.x * halfW, 0.02, p.z - n.z * halfW);
    roadUv.push(d / 9, 0, d / 9, spec.width / 9);
  }
  for (let i = 0; i < sampleCount; i++) {
    const a = i * 2;
    roadIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
  roadGeo.setIndex(roadIdx);
  roadGeo.computeVertexNormals();
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.receiveShadow = true;
  geometries.push(roadGeo);
  group.add(road);

  if (spec.env === 'city' || spec.env === 'highway') {
    const wet = wetnessOverlay().clone();
    wet.needsUpdate = true;
    const wetMat = new THREE.MeshStandardMaterial({ map: wet, transparent: true, opacity: 0.5, roughness: 0.2, metalness: 0.4 });
    materials.push(wetMat);
    const wetMesh = new THREE.Mesh(roadGeo, wetMat);
    wetMesh.position.y = 0.035;
    group.add(wetMesh);
  }

  // ------------------------------------------------------------- bordures
  const ribbon = (offset: number, width: number, y: number, color: number, side?: number) => {
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= sampleCount; i++) {
      const k = i % sampleCount;
      const p = points[k];
      const n = normals[k];
      const o = offset + (side ?? 0) * width;
      pos.push(p.x + n.x * o, y, p.z + n.z * o);
      pos.push(p.x + n.x * (o + width), y, p.z + n.z * (o + width));
    }
    for (let i = 0; i < sampleCount; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05 });
    materials.push(mat);
    geometries.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);
    return mesh;
  };

  const lineMat = 0xe8ecf2;
  ribbon(halfW - 0.55, 0.16, 0.045, lineMat);
  ribbon(-halfW + 0.39, 0.16, 0.045, lineMat);

  // vibreurs bicolores
  const curbPos: number[] = [];
  const curbColors: number[] = [];
  const curbIdx: number[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const k = i % sampleCount;
    const p = points[k];
    const n = normals[k];
    const red = Math.floor(i / 3) % 2 === 0;
    const c = red ? [0.75, 0.08, 0.08] : [0.92, 0.92, 0.94];
    for (const s of [-1, 1]) {
      curbPos.push(p.x + n.x * halfW * s, 0.05, p.z + n.z * halfW * s);
      curbPos.push(p.x + n.x * (halfW + 0.75) * s, 0.05, p.z + n.z * (halfW + 0.75) * s);
      curbColors.push(...c, ...c);
    }
  }
  for (let i = 0; i < sampleCount; i++) {
    const base = i * 4;
    curbIdx.push(base, base + 1, base + 4, base + 1, base + 5, base + 4);
    curbIdx.push(base + 2, base + 6, base + 3, base + 3, base + 6, base + 7);
  }
  const curbGeo = new THREE.BufferGeometry();
  curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
  curbGeo.setAttribute('color', new THREE.Float32BufferAttribute(curbColors, 3));
  curbGeo.setIndex(curbIdx);
  curbGeo.computeVertexNormals();
  geometries.push(curbGeo);
  const curbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  materials.push(curbMat);
  group.add(new THREE.Mesh(curbGeo, curbMat));

  // ligne centrale discontinue
  const dashPos: number[] = [];
  const dashIdx: number[] = [];
  let dashCount = 0;
  for (let i = 0; i < sampleCount; i += 4) {
    const k = i % sampleCount;
    const k2 = (i + 2) % sampleCount;
    const p = points[k];
    const p2 = points[k2];
    const n = normals[k];
    const w = 0.11;
    dashPos.push(p.x + n.x * w, 0.05, p.z + n.z * w, p.x - n.x * w, 0.05, p.z - n.z * w);
    dashPos.push(p2.x + n.x * w, 0.05, p2.z + n.z * w, p2.x - n.x * w, 0.05, p2.z - n.z * w);
    const a = dashCount * 4;
    dashIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    dashCount++;
  }
  const dashGeo = new THREE.BufferGeometry();
  dashGeo.setAttribute('position', new THREE.Float32BufferAttribute(dashPos, 3));
  dashGeo.setIndex(dashIdx);
  dashGeo.computeVertexNormals();
  geometries.push(dashGeo);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xd8dde5 });
  materials.push(dashMat);
  group.add(new THREE.Mesh(dashGeo, dashMat));

  // ------------------------------------------------------------- décor sol
  const grass = grassTexture().clone();
  grass.needsUpdate = true;
  grass.repeat.set(160, 160);
  textures.push(grass);
  const groundMat = new THREE.MeshStandardMaterial({
    map: grass,
    color: spec.groundColor,
    roughness: 0.95,
    metalness: 0.02,
  });
  materials.push(groundMat);
  const groundGeo = new THREE.PlaneGeometry(6000, 6000);
  groundGeo.rotateX(-Math.PI / 2);
  geometries.push(groundGeo);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.y = -0.03;
  ground.receiveShadow = true;
  group.add(ground);

  // ------------------------------------------------------------- murs physiques
  const walls: TrackWall[] = [];
  const wallStep = Math.max(1, Math.round(sampleCount / 150));
  for (let i = 0; i < sampleCount; i += wallStep) {
    const a = points[i];
    const b = points[(i + wallStep) % sampleCount];
    const n = normals[i];
    const t = new THREE.Vector3().subVectors(b, a);
    const len = t.length() * 1.1;
    const yaw = Math.atan2(t.x, t.z);
    for (const side of [-1, 1]) {
      walls.push({ x: a.x + n.x * halfW * side, z: a.z + n.z * halfW * side, yaw, length: len });
    }
  }

  // glissières visuelles
  const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa1ab, roughness: 0.38, metalness: 0.85, side: THREE.DoubleSide });
  materials.push(railMat);
  for (const side of [-1, 1]) {
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= sampleCount; i++) {
      const k = i % sampleCount;
      const p = points[k];
      const n = normals[k];
      const x = p.x + n.x * (halfW + 0.9) * side;
      const z = p.z + n.z * (halfW + 0.9) * side;
      pos.push(x, 0.05, z, x, 0.95, z);
    }
    for (let i = 0; i < sampleCount; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geometries.push(geo);
    group.add(new THREE.Mesh(geo, railMat));
  }

  // ------------------------------------------------------------- arche de départ
  const startP = points[0];
  const startN = normals[0];
  const startT = new THREE.Vector3().subVectors(points[1], points[0]).normalize();
  const startYaw = Math.atan2(startT.x, startT.z);
  const gantry = new THREE.Group();
  gantry.position.copy(startP);
  gantry.rotation.y = startYaw + Math.PI / 2;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, metalness: 0.6, roughness: 0.4 });
  materials.push(postMat);
  for (const sx of [-1, 1]) {
    const postGeo = new THREE.BoxGeometry(0.4, 7, 0.4);
    geometries.push(postGeo);
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(sx * (halfW + 1.6), 3.5, 0);
    post.castShadow = true;
    gantry.add(post);
  }
  const checker = checkerTexture().clone();
  checker.needsUpdate = true;
  checker.repeat.set(10, 1);
  textures.push(checker);
  const bannerMat = new THREE.MeshStandardMaterial({ map: checker, emissive: 0xffffff, emissiveMap: checker, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  materials.push(bannerMat);
  const bannerGeo = new THREE.PlaneGeometry((halfW + 1.8) * 2, 1.4);
  geometries.push(bannerGeo);
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.y = 6.5;
  gantry.add(banner);
  group.add(gantry);

  const lineTex = checkerTexture().clone();
  lineTex.needsUpdate = true;
  lineTex.repeat.set(spec.width / 2, 1);
  textures.push(lineTex);
  const lineMat2 = new THREE.MeshStandardMaterial({ map: lineTex, roughness: 0.7 });
  materials.push(lineMat2);
  const lineGeo = new THREE.PlaneGeometry(spec.width, 2);
  lineGeo.rotateX(-Math.PI / 2);
  geometries.push(lineGeo);
  const startLine = new THREE.Mesh(lineGeo, lineMat2);
  startLine.position.set(startP.x, 0.06, startP.z);
  startLine.rotation.y = startYaw;
  group.add(startLine);

  // ------------------------------------------------------------- arbres
  const qualityFactor = quality === 'low' ? 0.4 : quality === 'medium' ? 0.7 : 1;
  const treeCount = Math.max(0, Math.round(spec.props.trees * qualityFactor));
  if (treeCount > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.5, 3.2, 6);
    const leafGeo = spec.env === 'country' ? new THREE.IcosahedronGeometry(2.4, 0) : new THREE.ConeGeometry(2.2, 6.4, 7);
    geometries.push(trunkGeo, leafGeo);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3a28, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f5c2a, roughness: 0.9 });
    materials.push(trunkMat, leafMat);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, treeCount);
    leaves.castShadow = quality === 'high';
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    for (let i = 0; i < treeCount; i++) {
      const u = Math.random();
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const n = new THREE.Vector3(t.z, 0, -t.x).normalize();
      const side = Math.random() < 0.5 ? -1 : 1;
      const off = halfW + 7 + Math.random() * 62;
      const x = p.x + n.x * off * side;
      const z = p.z + n.z * off * side;
      const s = 0.7 + Math.random() * 1.2;
      m.compose(new THREE.Vector3(x, 1.6 * s, z), q.identity(), new THREE.Vector3(s, s, s));
      trunks.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, (3.2 + 2.6) * s, z), q.identity(), new THREE.Vector3(s, s, s));
      leaves.setMatrixAt(i, m);
      leaves.setColorAt(i, c.setHSL(0.26 + Math.random() * 0.08, 0.45, 0.2 + Math.random() * 0.14));
    }
    group.add(trunks, leaves);
  }

  // ------------------------------------------------------------- immeubles
  if (spec.props.buildings > 0) {
    const count = Math.max(6, Math.round(spec.props.buildings * qualityFactor));
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    geometries.push(boxGeo);
    const tex = facadeTexture().clone();
    tex.needsUpdate = true;
    tex.repeat.set(2, 4);
    textures.push(tex);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.62, metalness: 0.35 });
    materials.push(mat);
    const mesh = new THREE.InstancedMesh(boxGeo, mat, count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      const u = i / count;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const n = new THREE.Vector3(t.z, 0, -t.x).normalize();
      const side = i % 2 === 0 ? -1 : 1;
      const off = halfW + 20 + Math.random() * 140;
      const w = 16 + Math.random() * 26;
      const d = 16 + Math.random() * 26;
      const h = 24 + Math.random() * 95;
      m.compose(
        new THREE.Vector3(p.x + n.x * off * side, h / 2, p.z + n.z * off * side),
        q.setFromAxisAngle(UP, Math.random() * Math.PI),
        new THREE.Vector3(w, h, d),
      );
      mesh.setMatrixAt(i, m);
    }
    group.add(mesh);
  }

  // ------------------------------------------------------------- rochers
  if (spec.props.rocks) {
    const count = 70;
    const geo = new THREE.DodecahedronGeometry(2.2, 0);
    geometries.push(geo);
    const mat = new THREE.MeshStandardMaterial({ color: 0x6f6d67, roughness: 0.95, flatShading: true });
    materials.push(mat);
    const rocks = new THREE.InstancedMesh(geo, mat, count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const n = new THREE.Vector3(t.z, 0, -t.x).normalize();
      const side = Math.random() < 0.5 ? -1 : 1;
      const off = halfW + 9 + Math.random() * 45;
      const s = 0.8 + Math.random() * 3.4;
      m.compose(
        new THREE.Vector3(p.x + n.x * off * side, s * 0.6, p.z + n.z * off * side),
        q.setFromAxisAngle(UP, Math.random() * 6.28),
        new THREE.Vector3(s, s * 0.9, s),
      );
      rocks.setMatrixAt(i, m);
    }
    group.add(rocks);
  }

  // ------------------------------------------------------------- réverbères
  if (spec.props.lamps) {
    const count = Math.round(trackLength / 55);
    const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 8, 6);
    const headGeo = new THREE.BoxGeometry(1.1, 0.16, 0.4);
    geometries.push(poleGeo, headGeo);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3c424a, metalness: 0.7, roughness: 0.4 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffd98a, emissiveIntensity: 1.4 });
    materials.push(poleMat, headMat);
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, count);
    const heads = new THREE.InstancedMesh(headGeo, headMat, count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      const u = (i / count) * 0.999;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const n = new THREE.Vector3(t.z, 0, -t.x).normalize();
      const side = i % 2 === 0 ? -1 : 1;
      const off = halfW + 2.4;
      const x = p.x + n.x * off * side;
      const z = p.z + n.z * off * side;
      m.compose(new THREE.Vector3(x, 4, z), q.identity(), new THREE.Vector3(1, 1, 1));
      poles.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x - n.x * side * 0.5, 8.02, z - n.z * side * 0.5), q.identity(), new THREE.Vector3(1, 1, 1));
      heads.setMatrixAt(i, m);
    }
    group.add(poles, heads);
  }

  // ------------------------------------------------------------- tribunes
  if (spec.props.grandstands) {
    const standMat = new THREE.MeshStandardMaterial({ color: 0xb9c0ca, roughness: 0.65 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x27313f, metalness: 0.4, roughness: 0.5 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x2f5fb0, roughness: 0.6 });
    materials.push(standMat, roofMat, seatMat);
    for (let i = 0; i < 5; i++) {
      const u = (i / 5 + 0.06) % 1;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const n = new THREE.Vector3(t.z, 0, -t.x).normalize();
      const side = i % 2 === 0 ? 1 : -1;
      const stand = new THREE.Group();
      stand.position.set(p.x + n.x * (halfW + 16) * side, 0, p.z + n.z * (halfW + 16) * side);
      stand.rotation.y = Math.atan2(t.x, t.z);
      const baseGeo = new THREE.BoxGeometry(26, 5.5, 12);
      const roofGeo = new THREE.BoxGeometry(27, 0.5, 13);
      const seatsGeo = new THREE.BoxGeometry(24, 1.2, 9);
      geometries.push(baseGeo, roofGeo, seatsGeo);
      const base = new THREE.Mesh(baseGeo, standMat);
      base.position.y = 2.75;
      base.castShadow = true;
      base.receiveShadow = true;
      const seats = new THREE.Mesh(seatsGeo, seatMat);
      seats.position.set(0, 6, 0);
      seats.rotation.x = 0.25;
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.set(0, 9.5, 0);
      stand.add(base, seats, roof);
      group.add(stand);
    }
  }

  // ------------------------------------------------------------- villages
  if (spec.props.houses) {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x7b3a2b, roughness: 0.8 });
    materials.push(wallMat, roofMat);
    for (let i = 0; i < 9; i++) {
      const u = (i / 9 + 0.11) % 1;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const n = new THREE.Vector3(t.z, 0, -t.x).normalize();
      const side = i % 2 === 0 ? -1 : 1;
      const house = new THREE.Group();
      house.position.set(p.x + n.x * (halfW + 26) * side, 0, p.z + n.z * (halfW + 26) * side);
      house.rotation.y = Math.random() * Math.PI;
      const w = 8 + Math.random() * 4;
      const d = 7 + Math.random() * 4;
      const h = 5 + Math.random() * 2;
      const wallGeo = new THREE.BoxGeometry(w, h, d);
      const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.76, 3.4, 4);
      geometries.push(wallGeo, roofGeo);
      const body = new THREE.Mesh(wallGeo, wallMat);
      body.position.y = h / 2;
      body.castShadow = true;
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.y = h + 1.7;
      roof.rotation.y = Math.PI / 4;
      house.add(body, roof);
      group.add(house);
    }
  }

  // ------------------------------------------------------------- panneaux
  if (spec.props.signs) {
    const signMat = new THREE.MeshStandardMaterial({ color: 0x1d3f7a, roughness: 0.6, metalness: 0.2 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x5a616b, metalness: 0.6, roughness: 0.4 });
    materials.push(signMat, legMat);
    for (let i = 0; i < 8; i++) {
      const u = (i / 8 + 0.03) % 1;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const n = new THREE.Vector3(t.z, 0, -t.x).normalize();
      const side = i % 2 === 0 ? -1 : 1;
      const sign = new THREE.Group();
      sign.position.set(p.x + n.x * (halfW + 3.4) * side, 0, p.z + n.z * (halfW + 3.4) * side);
      sign.rotation.y = Math.atan2(t.x, t.z) + Math.PI / 2;
      const boardGeo = new THREE.BoxGeometry(3.2, 1.7, 0.12);
      const legGeo = new THREE.BoxGeometry(0.12, 2.4, 0.12);
      geometries.push(boardGeo, legGeo);
      const board = new THREE.Mesh(boardGeo, signMat);
      board.position.y = 3.2;
      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(sx * 1.2, 1.2, 0);
        sign.add(leg);
      }
      sign.add(board);
      group.add(sign);
    }
  }

  // ------------------------------------------------------------- circulation
  if (spec.props.traffic) {
    const count = Math.round(trackLength / 90);
    const bodyGeo = new THREE.BoxGeometry(1.9, 0.85, 4.4);
    const cabinGeo = new THREE.BoxGeometry(1.7, 0.7, 2.2);
    geometries.push(bodyGeo, cabinGeo);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.5 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x1b2430, roughness: 0.2, metalness: 0.7 });
    materials.push(bodyMat, cabinMat);
    const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
    const cabins = new THREE.InstancedMesh(cabinGeo, cabinMat, count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const u = (i / count + 0.35) % 1;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const n = new THREE.Vector3(t.z, 0, -t.x).normalize();
      const side = i % 2 === 0 ? -1 : 1;
      const off = halfW + 1.9;
      const x = p.x + n.x * off * side;
      const z = p.z + n.z * off * side;
      q.setFromAxisAngle(UP, Math.atan2(t.x, t.z));
      m.compose(new THREE.Vector3(x, 0.55, z), q, new THREE.Vector3(1, 1, 1));
      bodies.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, 1.3, z), q, new THREE.Vector3(1, 1, 1));
      cabins.setMatrixAt(i, m);
      bodies.setColorAt(i, color.setHSL(Math.random(), 0.5, 0.45));
    }
    group.add(bodies, cabins);
  }

  // ------------------------------------------------------------- horizon
  if (spec.env !== 'city') {
    const count = 46;
    const geo = new THREE.ConeGeometry(160, 230, 5);
    geometries.push(geo);
    const mat = new THREE.MeshStandardMaterial({ color: 0x415a49, roughness: 1, flatShading: true });
    materials.push(mat);
    const hills = new THREE.InstancedMesh(geo, mat, count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = 1700 + Math.random() * 900;
      const s = 0.7 + Math.random() * 1.6;
      m.compose(
        new THREE.Vector3(Math.cos(a) * r, -40, Math.sin(a) * r),
        q.setFromAxisAngle(UP, Math.random() * 6.28),
        new THREE.Vector3(s, s, s),
      );
      hills.setMatrixAt(i, m);
    }
    group.add(hills);
  }

  // ------------------------------------------------------------- minimap
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  const spanX = maxX - minX || 1;
  const spanZ = maxZ - minZ || 1;
  const minimap = points.map((p) => [0.08 + ((p.x - minX) / spanX) * 0.84, 0.08 + ((p.z - minZ) / spanZ) * 0.84] as [number, number]);

  const start = {
    x: startP.x,
    z: startP.z,
    yaw: Math.atan2(-startT.x, -startT.z),
  };
  void startN;

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const mat of materials) mat.dispose();
    for (const tex of textures) tex.dispose();
    group.parent?.remove(group);
    void startYaw;
  };

  return { spec, curve, length: trackLength, points, normals, walls, minimap, group, dispose };
}

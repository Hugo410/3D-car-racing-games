/**
 * Catalogue des véhicules. Chaque voiture est une fiche de données :
 * le modèle 3D est généré à partir de ces proportions (aucune image 2D).
 */

export type BodyStyle =
  | 'hatch'
  | 'sedan'
  | 'roadster'
  | 'suv'
  | 'truck'
  | 'muscle'
  | 'gt'
  | 'rally'
  | 'super'
  | 'hyper';

export interface CarSpec {
  id: string;
  brand: string;
  name: string;
  style: BodyStyle;
  price: number;
  /** Puissance en chevaux. */
  power: number;
  mass: number;
  /** Vitesse max en km/h. */
  topSpeed: number;
  /** 0.75 (lourd) à 1 (collant). */
  grip: number;
  /** 0.75 (pataud) à 1 (vif). */
  handling: number;
  brake: number;
  length: number;
  width: number;
  height: number;
  color: number;
}

export interface Upgrades {
  engine: number;
  brakes: number;
  gearbox: number;
  tires: number;
}

export const MAX_UPGRADE = 3;
export const UPGRADE_COST = [6000, 12000, 22000];
export const UPGRADE_LABEL = {
  engine: 'Moteur',
  brakes: 'Freins',
  gearbox: 'Transmission',
  tires: 'Pneus',
} as const;

export const defaultUpgrades = (): Upgrades => ({ engine: 0, brakes: 0, gearbox: 0, tires: 0 });

interface Row {
  id: string;
  brand: string;
  name: string;
  style: BodyStyle;
  price: number;
  power: number;
  mass: number;
  topSpeed: number;
  grip: number;
  handling: number;
  brake: number;
  length: number;
  width: number;
  height: number;
  color: number;
}

const C = (
  id: string,
  brand: string,
  name: string,
  style: BodyStyle,
  price: number,
  power: number,
  mass: number,
  topSpeed: number,
  grip: number,
  handling: number,
  brake: number,
  length: number,
  width: number,
  height: number,
  color: number,
): Row => ({ id, brand, name, style, price, power, mass, topSpeed, grip, handling, brake, length, width, height, color });

/** 30 véhicules répartis en 6 gammes de prix. */
export const CARS: CarSpec[] = [
  C('vega-compact', 'Vega', 'Compact', 'hatch', 0, 118, 1120, 195, 0.86, 0.88, 0.8, 3.9, 1.78, 1.45, 0x2f6dff),
  C('vega-metro', 'Vega', 'Metro GT', 'hatch', 64000, 240, 1100, 245, 0.93, 0.95, 0.92, 4.0, 1.8, 1.42, 0xffc21f),
  C('mistral-120', 'Mistral', '120', 'sedan', 24000, 145, 1280, 210, 0.88, 0.86, 0.84, 4.5, 1.82, 1.45, 0xd9dde3),
  C('mistral-hybride', 'Mistral', 'Hybrid-E', 'sedan', 142000, 330, 1650, 260, 0.89, 0.84, 0.9, 4.75, 1.9, 1.45, 0x6f7b8a),
  C('onyx-city', 'Onyx', 'City', 'sedan', 36000, 165, 1400, 215, 0.87, 0.85, 0.85, 4.6, 1.84, 1.46, 0x1d2b3a),
  C('onyx-executive', 'Onyx', 'Executive', 'sedan', 95000, 300, 1750, 250, 0.86, 0.82, 0.88, 4.95, 1.92, 1.47, 0x101417),
  C('onyx-phantom', 'Onyx', 'Phantom', 'sedan', 235000, 450, 1800, 300, 0.9, 0.86, 0.93, 5.05, 1.96, 1.44, 0x30323a),
  C('kestrel-s2', 'Kestrel', 'S2', 'roadster', 42000, 205, 1180, 240, 0.95, 0.93, 0.9, 4.1, 1.82, 1.26, 0xe23a2e),
  C('kestrel-speedster', 'Kestrel', 'Speedster', 'roadster', 138000, 400, 1250, 290, 0.95, 0.94, 0.93, 4.25, 1.88, 1.22, 0xf2f4f7),
  C('titan-ranger', 'Titan', 'Ranger', 'truck', 45000, 260, 2100, 190, 0.8, 0.76, 0.82, 5.3, 2.0, 1.86, 0x3e5b3a),
  C('titan-brute', 'Titan', 'Brute V8', 'truck', 108000, 420, 2300, 215, 0.79, 0.74, 0.84, 5.55, 2.06, 1.94, 0x59241d),
  C('aurora-v40', 'Aurora', 'V40', 'suv', 58000, 250, 1950, 210, 0.82, 0.78, 0.85, 4.8, 1.94, 1.72, 0xc8ccd2),
  C('aurora-titan', 'Aurora', 'Titan XL', 'suv', 84000, 320, 2200, 225, 0.8, 0.75, 0.86, 5.05, 2.0, 1.8, 0x24303c),
  C('aurora-eclipse', 'Aurora', 'Eclipse', 'suv', 155000, 400, 2050, 240, 0.84, 0.8, 0.89, 4.9, 1.98, 1.7, 0x6d2c8a),
  C('falcon-gt', 'Falcon', 'GT', 'gt', 96000, 340, 1520, 280, 0.93, 0.9, 0.91, 4.55, 1.92, 1.28, 0x0e6b4f),
  C('falcon-endurance', 'Falcon', 'Endurance', 'gt', 148000, 420, 1620, 305, 0.92, 0.88, 0.92, 4.7, 1.96, 1.3, 0x1b2b46),
  C('falcon-legacy', 'Falcon', 'Legacy', 'gt', 288000, 530, 1550, 330, 0.94, 0.91, 0.94, 4.62, 1.94, 1.24, 0xb3141c),
  C('vortex-rs', 'Vortex', 'RS', 'rally', 88000, 300, 1350, 250, 0.9, 0.94, 0.92, 4.25, 1.86, 1.42, 0x1f6fd8),
  C('vortex-wrx', 'Vortex', 'WRX', 'rally', 118000, 350, 1380, 265, 0.93, 0.95, 0.93, 4.35, 1.88, 1.4, 0x0d2740),
  C('vortex-mantis', 'Vortex', 'Mantis', 'hyper', 420000, 700, 1320, 355, 0.98, 0.96, 0.97, 4.6, 1.98, 1.12, 0x1ad1c8),
  C('razor-mk2', 'Razor', 'MK2', 'hatch', 52000, 220, 1180, 235, 0.92, 0.93, 0.9, 3.95, 1.8, 1.4, 0x2b2f36),
  C('razor-evo', 'Razor', 'Evo', 'rally', 168000, 380, 1300, 275, 0.94, 0.96, 0.94, 4.3, 1.88, 1.4, 0xf4f6f9),
  C('tempest-v8', 'Tempest', 'V8', 'muscle', 78000, 380, 1700, 270, 0.85, 0.86, 0.86, 4.85, 1.94, 1.34, 0xd9721a),
  C('tempest-nitro', 'Tempest', 'Nitro', 'muscle', 132000, 480, 1650, 295, 0.84, 0.84, 0.88, 4.9, 1.96, 1.3, 0x20232a),
  C('zenith-sport', 'Zenith', 'Sport', 'gt', 120000, 390, 1480, 300, 0.94, 0.92, 0.92, 4.6, 1.92, 1.24, 0xf0c400),
  C('zenith-gts', 'Zenith', 'GTS', 'gt', 210000, 480, 1520, 320, 0.95, 0.93, 0.94, 4.7, 1.94, 1.26, 0xe8ebf0),
  C('zenith-sovereign', 'Zenith', 'Sovereign', 'hyper', 680000, 840, 1350, 380, 0.97, 0.94, 0.97, 4.75, 2.02, 1.16, 0x2a1b4a),
  C('nero-competizione', 'Nero', 'Competizione', 'super', 165000, 460, 1420, 315, 0.96, 0.94, 0.95, 4.5, 1.96, 1.18, 0x111417),
  C('nero-stradale', 'Nero', 'Stradale', 'super', 245000, 520, 1450, 330, 0.96, 0.95, 0.96, 4.55, 1.98, 1.15, 0x9c1b1b),
  C('nero-apex', 'Nero', 'Apex', 'hyper', 520000, 780, 1280, 370, 0.99, 0.97, 0.98, 4.65, 2.0, 1.12, 0x0e4d3c),
];

export const CARS_BY_ID = new Map(CARS.map((car) => [car.id, car]));

export const getCar = (id: string): CarSpec => CARS_BY_ID.get(id) ?? CARS[0];

/** Puissance / poids : sert au calcul de l'accélération. */
export const powerToWeight = (car: CarSpec) => car.power / car.mass;

/** 0-100 km/h théorique, uniquement pour l'affichage du garage. */
export function zeroToHundred(car: CarSpec, up: Upgrades): number {
  const power = car.power * (1 + up.engine * 0.08);
  const grip = car.grip + up.tires * 0.015;
  const accel = Math.min(16, (power / car.mass) * 36 * grip);
  return Math.max(2.1, 100 / (accel * 3.6));
}

export function withUpgrades(car: CarSpec, up: Upgrades) {
  const engine = 1 + up.engine * 0.08;
  return {
    power: car.power * engine,
    mass: car.mass,
    topSpeed: Math.round(car.topSpeed * (1 + up.engine * 0.025 + up.gearbox * 0.02)),
    grip: Math.min(1.08, car.grip + up.tires * 0.02),
    handling: Math.min(1.12, car.handling + up.tires * 0.01),
    brakes: car.brake + up.brakes * 0.08,
  };
}

export const formatPrice = (n: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);

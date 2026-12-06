/**
 * Définition des circuits. La géométrie est générée à partir d'un rayon
 * modulé par des harmoniques : les tracés restent fermés et ne se croisent
 * jamais, et chaque environnement a sa propre identité.
 */

export type TrackId = 'circuit' | 'city' | 'mountain' | 'highway' | 'country';
export type WeatherKind = 'clear' | 'rain' | 'fog';

export interface Harmonic {
  amp: number;
  freq: number;
  phase: number;
}

export interface TrackSpec {
  id: TrackId;
  name: string;
  subtitle: string;
  difficulty: 1 | 2 | 3;
  width: number;
  baseRadius: number;
  scaleX: number;
  scaleZ: number;
  harmonics: Harmonic[];
  env: 'circuit' | 'city' | 'mountain' | 'highway' | 'country';
  groundColor: number;
  groundColor2: number;
  skyTint: number;
  fogColor: number;
  props: {
    buildings: number;
    trees: number;
    lamps: boolean;
    grandstands: boolean;
    traffic: boolean;
    rocks: boolean;
    signs: boolean;
    houses: boolean;
  };
}

export const TRACKS: TrackSpec[] = [
  {
    id: 'circuit',
    name: 'Circuit de Valmont',
    subtitle: 'Circuit professionnel · 2,1 km',
    difficulty: 1,
    width: 14,
    baseRadius: 300,
    scaleX: 1.28,
    scaleZ: 0.92,
    harmonics: [
      { amp: 42, freq: 2, phase: 0.4 },
      { amp: 26, freq: 3, phase: 1.1 },
    ],
    env: 'circuit',
    groundColor: 0x2f4a2b,
    groundColor2: 0x37542f,
    skyTint: 0x8fc4ff,
    fogColor: 0xbfd6ef,
    props: { buildings: 0, trees: 220, lamps: true, grandstands: true, traffic: false, rocks: false, signs: true, houses: false },
  },
  {
    id: 'city',
    name: 'Néocité',
    subtitle: 'Ville moderne · 1,7 km',
    difficulty: 2,
    width: 13,
    baseRadius: 265,
    scaleX: 1.12,
    scaleZ: 1.0,
    harmonics: [
      { amp: 54, freq: 2, phase: 0.0 },
      { amp: 30, freq: 4, phase: 0.5 },
    ],
    env: 'city',
    groundColor: 0x292c31,
    groundColor2: 0x32363d,
    skyTint: 0xa9b9cf,
    fogColor: 0x9fb0c6,
    props: { buildings: 110, trees: 40, lamps: true, grandstands: false, traffic: true, rocks: false, signs: true, houses: false },
  },
  {
    id: 'mountain',
    name: 'Col de Rochebrune',
    subtitle: 'Montagne · 1,9 km',
    difficulty: 3,
    width: 10.5,
    baseRadius: 240,
    scaleX: 1.06,
    scaleZ: 1.16,
    harmonics: [
      { amp: 68, freq: 3, phase: 0.3 },
      { amp: 34, freq: 5, phase: 1.7 },
    ],
    env: 'mountain',
    groundColor: 0x38512c,
    groundColor2: 0x46602f,
    skyTint: 0x9dc6f0,
    fogColor: 0xc7d8ea,
    props: { buildings: 0, trees: 460, lamps: false, grandstands: false, traffic: false, rocks: true, signs: true, houses: false },
  },
  {
    id: 'highway',
    name: 'Autoroute A9',
    subtitle: 'Autoroute · 2,6 km',
    difficulty: 1,
    width: 16.5,
    baseRadius: 340,
    scaleX: 1.52,
    scaleZ: 0.78,
    harmonics: [
      { amp: 32, freq: 2, phase: 0.9 },
      { amp: 18, freq: 3, phase: 2.2 },
    ],
    env: 'highway',
    groundColor: 0x4b5338,
    groundColor2: 0x565f3f,
    skyTint: 0x94bde8,
    fogColor: 0xc3d6e8,
    props: { buildings: 18, trees: 150, lamps: true, grandstands: false, traffic: true, rocks: false, signs: true, houses: false },
  },
  {
    id: 'country',
    name: 'Route des Coteaux',
    subtitle: 'Campagne · 2,0 km',
    difficulty: 2,
    width: 11,
    baseRadius: 255,
    scaleX: 1.2,
    scaleZ: 1.08,
    harmonics: [
      { amp: 46, freq: 2, phase: 2.1 },
      { amp: 30, freq: 3, phase: 0.0 },
    ],
    env: 'country',
    groundColor: 0x557038,
    groundColor2: 0x637f3d,
    skyTint: 0xb8d8f2,
    fogColor: 0xd6e5ee,
    props: { buildings: 6, trees: 300, lamps: false, grandstands: false, traffic: true, rocks: false, signs: true, houses: true },
  },
];

export const getTrack = (id: TrackId): TrackSpec => TRACKS.find((t) => t.id === id) ?? TRACKS[0];

export const TIME_PRESETS = [
  { label: 'Aube', value: 6 },
  { label: 'Matin', value: 9 },
  { label: 'Midi', value: 13 },
  { label: 'Coucher', value: 19 },
  { label: 'Nuit', value: 23 },
];

export const WEATHER_LABEL: Record<WeatherKind, string> = {
  clear: 'Dégagé',
  rain: 'Pluie',
  fog: 'Brouillard',
};

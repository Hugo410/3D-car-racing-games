import { useSyncExternalStore } from 'react';
import { UPGRADE_COST, defaultUpgrades, getCar, type Upgrades } from '../data/cars';
import { getTrack, type TrackId, type WeatherKind } from '../data/tracks';
import { CAREER_EVENTS } from '../data/career';

export type Screen = 'menu' | 'garage' | 'quickrace' | 'career' | 'settings' | 'race' | 'results';
export type RaceMode = 'race' | 'timeattack' | 'free' | 'career';
export type Quality = 'low' | 'medium' | 'high';

export interface CarSetup {
  paint: number;
  /** index du style de jante */
  wheels: number;
  /** index de teinte des vitres */
  glass: number;
  /** index de l'aileron */
  spoiler: number;
}

export interface Settings {
  quality: Quality;
  volume: number;
  music: boolean;
  motionBlur: boolean;
  shake: boolean;
}

export interface RaceConfig {
  mode: RaceMode;
  trackId: TrackId;
  carId: string;
  opponents: number;
  laps: number;
  timeOfDay: number;
  weather: WeatherKind;
  eventId?: string;
}

export interface RaceResult {
  mode: RaceMode;
  trackId: TrackId;
  carId: string;
  eventId?: string;
  finished: boolean;
  position: number;
  totalTime: number;
  bestLap: number;
  laps: number;
  credits: number;
  xp: number;
  newBestLap: boolean;
  levelUp: boolean;
}

export interface CareerRecord {
  completed: boolean;
  bestPosition: number;
}

export interface Progress {
  credits: number;
  xp: number;
  owned: string[];
  setups: Record<string, CarSetup>;
  upgrades: Record<string, Upgrades>;
  bestLaps: Record<string, number>;
  bestTimes: Record<string, number>;
  races: number;
  wins: number;
  career: Record<string, CareerRecord>;
}

export interface GameState {
  screen: Screen;
  garageTab: 'cars' | 'look' | 'perf';
  selectedCar: string;
  raceConfig: RaceConfig;
  settings: Settings;
  progress: Progress;
  lastResult: RaceResult | null;
  raceKey: number;
}

const STORAGE_KEY = 'ultimate-drive-3d-v1';

const defaultSetup = (carId: string): CarSetup => ({
  paint: getCar(carId).color,
  wheels: 0,
  glass: 0,
  spoiler: 0,
});

export const xpForLevel = (level: number) => 150 * level * level;
export const levelFromXp = (xp: number) => Math.max(1, Math.floor(Math.sqrt(xp / 150)) + 1);

function initialState(): GameState {
  const starter = 'vega-compact';
  return {
    screen: 'menu',
    garageTab: 'cars',
    selectedCar: starter,
    raceConfig: {
      mode: 'race',
      trackId: 'circuit',
      carId: starter,
      opponents: 4,
      laps: 3,
      timeOfDay: 16,
      weather: 'clear',
    },
    settings: { quality: 'high', volume: 70, music: true, motionBlur: true, shake: true },
    progress: {
      credits: 24000,
      xp: 0,
      owned: [starter],
      setups: {},
      upgrades: {},
      bestLaps: {},
      bestTimes: {},
      races: 0,
      wins: 0,
      career: {},
    },
    lastResult: null,
    raceKey: 0,
  };
}

function load(): GameState {
  const base = initialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<GameState>;
    const owned = Array.from(new Set([...base.progress.owned, ...(saved.progress?.owned ?? [])]));
    return {
      ...base,
      selectedCar: saved.selectedCar && getCar(saved.selectedCar) ? saved.selectedCar : base.selectedCar,
      settings: { ...base.settings, ...(saved.settings ?? {}) },
      progress: { ...base.progress, ...(saved.progress ?? {}), owned },
      raceConfig: { ...base.raceConfig, ...(saved.raceConfig ?? {}) },
    };
  } catch {
    return base;
  }
}

let state: GameState = load();
const listeners = new Set<() => void>();

function persist() {
  try {
    const { progress, settings, selectedCar, raceConfig } = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ progress, settings, selectedCar, raceConfig }));
  } catch {
    /* stockage indisponible : la partie reste jouable en mémoire */
  }
}

export const getState = () => state;

export function update(patch: Partial<GameState> | ((s: GameState) => Partial<GameState>)) {
  const next = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...next };
  persist();
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useGame(): GameState {
  return useSyncExternalStore(subscribe, getState, getState);
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

export const setScreen = (screen: Screen) => update({ screen });
export const selectCar = (carId: string) => update({ selectedCar: carId });

/** Sélectionne la voiture pour le garage ET pour la prochaine course. */
export function chooseCar(carId: string) {
  update((s) => ({ selectedCar: carId, raceConfig: { ...s.raceConfig, carId } }));
}

export function openGarage(tab: 'cars' | 'look' | 'perf' = 'cars') {
  update({ screen: 'garage', garageTab: tab });
}

export function setRaceConfig(patch: Partial<RaceConfig>) {
  update((s) => ({ raceConfig: { ...s.raceConfig, ...patch } }));
}

export function setupOf(carId: string, stateOverride?: GameState): CarSetup {
  const s = stateOverride ?? state;
  return s.progress.setups[carId] ?? defaultSetup(carId);
}

export const upgradesOf = (carId: string): Upgrades => state.progress.upgrades[carId] ?? defaultUpgrades();

export function isOwned(carId: string) {
  return state.progress.owned.includes(carId);
}

export function buyCar(carId: string): boolean {
  const car = getCar(carId);
  if (isOwned(carId) || state.progress.credits < car.price) return false;
  update((s) => ({
    selectedCar: carId,
    progress: {
      ...s.progress,
      credits: s.progress.credits - car.price,
      owned: [...s.progress.owned, carId],
    },
  }));
  return true;
}

export function setCarSetup(carId: string, patch: Partial<CarSetup>) {
  update((s) => ({
    progress: {
      ...s.progress,
      setups: { ...s.progress.setups, [carId]: { ...setupOf(carId, s), ...patch } },
    },
  }));
}

export function buyUpgrade(carId: string, key: keyof Upgrades): boolean {
  const up = upgradesOf(carId);
  const level = up[key];
  if (level >= 3) return false;
  const cost = UPGRADE_COST[level];
  if (state.progress.credits < cost) return false;
  update((s) => {
    const current = s.progress.upgrades[carId] ?? defaultUpgrades();
    return {
      progress: {
        ...s.progress,
        credits: s.progress.credits - cost,
        upgrades: { ...s.progress.upgrades, [carId]: { ...current, [key]: level + 1 } },
      },
    };
  });
  return true;
}

export function updateSettings(patch: Partial<Settings>) {
  update((s) => ({ settings: { ...s.settings, ...patch } }));
}

export function startRace(config?: Partial<RaceConfig>) {
  update((s) => {
    const carId = config?.carId ?? s.raceConfig.carId ?? s.selectedCar;
    return {
      screen: 'race',
      selectedCar: carId,
      lastResult: null,
      raceKey: s.raceKey + 1,
      raceConfig: {
        ...s.raceConfig,
        ...config,
        carId,
        mode: config?.mode ?? s.raceConfig.mode,
      },
    };
  });
}

export function restartRace() {
  update((s) => ({ screen: 'race', raceKey: s.raceKey + 1, lastResult: null }));
}

/** Applique les gains d'une course terminée et renvoie le résultat final. */
export function finishRace(input: {
  mode: RaceMode;
  trackId: TrackId;
  carId: string;
  eventId?: string;
  opponents: number;
  finished: boolean;
  position: number;
  totalTime: number;
  bestLap: number;
  laps: number;
}): RaceResult {
  const event = input.eventId ? CAREER_EVENTS.find((e) => e.id === input.eventId) : undefined;
  const beforeLevel = levelFromXp(state.progress.xp);

  let credits = 0;
  let xp = 0;
  if (input.mode === 'race' || input.mode === 'career') {
    const base = 3500 + input.opponents * 1200 + input.laps * 700;
    const mul = !input.finished ? 0 : input.position === 1 ? 1 : input.position === 2 ? 0.6 : input.position === 3 ? 0.4 : 0.22;
    credits = Math.round(base * mul);
    xp = Math.round((90 + input.opponents * 25 + input.laps * 35) * (0.4 + mul));
    if (event) {
      credits += input.position === 1 && input.finished ? event.reward : Math.round(event.reward * 0.2);
      xp += input.position === 1 && input.finished ? event.xp : Math.round(event.xp * 0.25);
    }
  } else if (input.mode === 'timeattack' && input.finished) {
    credits = 2500;
    xp = 120;
  }

  const lapKey = `${input.trackId}:${input.carId}`;
  const prevBest = state.progress.bestLaps[lapKey];
  const newBestLap = input.finished && input.bestLap > 0 && (!prevBest || input.bestLap < prevBest);
  const prevTime = state.progress.bestTimes[input.trackId];
  const bestTime = input.finished && (!prevTime || input.totalTime < prevTime) ? input.totalTime : prevTime;

  const result: RaceResult = {
    ...input,
    credits,
    xp,
    newBestLap,
    levelUp: levelFromXp(state.progress.xp + xp) > beforeLevel,
  };

  update((s) => {
    const career = { ...s.progress.career };
    if (input.eventId) {
      const prev = career[input.eventId];
      career[input.eventId] = {
        completed: prev?.completed || input.position === 1,
        bestPosition: Math.min(prev?.bestPosition ?? 99, input.position),
      };
    }
    return {
      screen: 'results',
      lastResult: result,
      progress: {
        ...s.progress,
        credits: s.progress.credits + credits,
        xp: s.progress.xp + xp,
        races: s.progress.races + 1,
        wins: s.progress.wins + (input.position === 1 && input.finished ? 1 : 0),
        bestLaps: newBestLap ? { ...s.progress.bestLaps, [lapKey]: input.bestLap } : s.progress.bestLaps,
        bestTimes: bestTime ? { ...s.progress.bestTimes, [input.trackId]: bestTime } : s.progress.bestTimes,
        career,
      },
    };
  });
  return result;
}

export function resetProgress() {
  const fresh = initialState();
  update({ progress: fresh.progress, selectedCar: fresh.selectedCar, lastResult: null });
}

/** Petit utilitaire de configuration de course : la piste donne le nombre de tours par défaut. */
export function defaultRaceConfig(trackId: TrackId): Partial<RaceConfig> {
  const track = getTrack(trackId);
  return { trackId, laps: track.env === 'circuit' ? 3 : 2 };
}

import type { TrackId, WeatherKind } from './tracks';

export interface CareerEvent {
  id: string;
  name: string;
  description: string;
  trackId: TrackId;
  laps: number;
  opponents: number;
  level: number;
  reward: number;
  xp: number;
  timeOfDay: number;
  weather: WeatherKind;
}

/** 10 épreuves, débloquées par le niveau du joueur. */
export const CAREER_EVENTS: CareerEvent[] = [
  {
    id: 'rookie-cup',
    name: 'Coupe Rookie',
    description: 'Première course sur le circuit de Valmont. Fais tes preuves.',
    trackId: 'circuit',
    laps: 2,
    opponents: 3,
    level: 1,
    reward: 9000,
    xp: 180,
    timeOfDay: 10,
    weather: 'clear',
  },
  {
    id: 'city-sprint',
    name: 'Sprint Urbain',
    description: 'Trois tours dans les rues de Néocité, à l’heure de pointe.',
    trackId: 'city',
    laps: 3,
    opponents: 5,
    level: 1,
    reward: 14000,
    xp: 240,
    timeOfDay: 18,
    weather: 'clear',
  },
  {
    id: 'night-run',
    name: 'Night Run',
    description: 'La ville s’illumine. La pluie rend l’asphalte traître.',
    trackId: 'city',
    laps: 3,
    opponents: 5,
    level: 2,
    reward: 22000,
    xp: 320,
    timeOfDay: 23,
    weather: 'rain',
  },
  {
    id: 'mountain-climb',
    name: 'Montée du Col',
    description: 'Virages serrés, précipice à droite. Reste concentré.',
    trackId: 'mountain',
    laps: 3,
    opponents: 4,
    level: 2,
    reward: 26000,
    xp: 360,
    timeOfDay: 8,
    weather: 'fog',
  },
  {
    id: 'highway-rush',
    name: 'Highway Rush',
    description: 'Longues lignes droites. La vitesse maximale fait la différence.',
    trackId: 'highway',
    laps: 3,
    opponents: 6,
    level: 3,
    reward: 32000,
    xp: 420,
    timeOfDay: 17,
    weather: 'clear',
  },
  {
    id: 'country-classic',
    name: 'Classique des Coteaux',
    description: 'Les routes de campagne, au coucher du soleil.',
    trackId: 'country',
    laps: 4,
    opponents: 5,
    level: 3,
    reward: 38000,
    xp: 480,
    timeOfDay: 19,
    weather: 'clear',
  },
  {
    id: 'valmont-gp',
    name: 'Grand Prix de Valmont',
    description: 'Six adversaires, quatre tours, aucun cadeau.',
    trackId: 'circuit',
    laps: 4,
    opponents: 7,
    level: 4,
    reward: 52000,
    xp: 600,
    timeOfDay: 13,
    weather: 'clear',
  },
  {
    id: 'storm-apex',
    name: 'Storm Apex',
    description: 'Orage sur la montagne. Adhérence minimale.',
    trackId: 'mountain',
    laps: 4,
    opponents: 6,
    level: 4,
    reward: 62000,
    xp: 680,
    timeOfDay: 22,
    weather: 'rain',
  },
  {
    id: 'city-dusk',
    name: 'Néocité Dusk',
    description: 'Cinq tours entre les gratte-ciel, au crépuscule.',
    trackId: 'city',
    laps: 5,
    opponents: 7,
    level: 5,
    reward: 80000,
    xp: 800,
    timeOfDay: 20,
    weather: 'clear',
  },
  {
    id: 'ultimate-crown',
    name: 'Ultimate Crown',
    description: 'L’épreuve finale : 6 tours, 8 pilotes, nuit et pluie.',
    trackId: 'highway',
    laps: 6,
    opponents: 8,
    level: 6,
    reward: 150000,
    xp: 1200,
    timeOfDay: 23,
    weather: 'rain',
  },
];

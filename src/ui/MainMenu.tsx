import { getCar, formatPrice, zeroToHundred, withUpgrades, defaultUpgrades } from '../data/cars';
import { getTrack } from '../data/tracks';
import {
  levelFromXp,
  openGarage,
  setScreen,
  setupOf,
  startRace,
  useGame,
  xpForLevel,
} from '../state/store';
import { useCarPreview, useStudioScene } from './components';
import { audio } from '../audio/audio';

const ITEMS = [
  { id: 'play', title: 'JOUER', sub: 'Lancer la course configurée', accent: true },
  { id: 'garage', title: 'GARAGE', sub: '30 véhicules · peinture · jantes · upgrades' },
  { id: 'quick', title: 'COURSE RAPIDE', sub: 'Choisir circuit, voiture et adversaires' },
  { id: 'career', title: 'MODE CARRIÈRE', sub: '10 épreuves · récompenses · niveaux' },
  { id: 'custom', title: 'PERSONNALISATION', sub: 'Peinture, vitres, aileron, jantes' },
  { id: 'settings', title: 'PARAMÈTRES', sub: 'Graphismes · audio · sauvegarde' },
];

export default function MainMenu() {
  const state = useGame();
  const car = getCar(state.selectedCar);
  const track = getTrack(state.raceConfig.trackId);
  const setup = setupOf(state.selectedCar);
  const upgrades = state.progress.upgrades[state.selectedCar] ?? defaultUpgrades();
  const tuned = withUpgrades(car, upgrades);
  const level = levelFromXp(state.progress.xp);
  const nextXp = xpForLevel(level);
  const prevXp = xpForLevel(level - 1);
  const pct = Math.min(100, ((state.progress.xp - prevXp) / Math.max(1, nextXp - prevXp)) * 100);
  const { ref, studio, generation } = useStudioScene('showcase', state.settings.quality);
  useCarPreview(studio, car, setup, generation);

  const activate = (id: string) => {
    audio.ensure();
    if (id === 'play') startRace({ carId: state.selectedCar });
    if (id === 'garage') openGarage('cars');
    if (id === 'quick') setScreen('quickrace');
    if (id === 'career') setScreen('career');
    if (id === 'custom') openGarage('look');
    if (id === 'settings') setScreen('settings');
  };

  return (
    <div className="screen menu-screen">
      <div className="scene-bg" ref={ref} />
      <div className="scene-vignette" />

      <header className="menu-header">
        <div className="brand">
          <span className="brand-mark">UD</span>
          <div>
            <h1>
              ULTIMATE<span>DRIVE</span>
            </h1>
            <p>COURSE 3D · ÉDITION 2026</p>
          </div>
        </div>
        <div className="profile">
          <div className="level">
            <span>NIVEAU {level}</span>
            <div className="xp-track">
              <i style={{ width: `${pct}%` }} />
            </div>
            <small>
              {state.progress.xp} / {nextXp} XP
            </small>
          </div>
          <div className="credits">{formatPrice(state.progress.credits)}</div>
        </div>
      </header>

      <div className="menu-body">
        <nav className="menu-list" aria-label="Menu principal">
          {ITEMS.map((item, i) => (
            <button
              key={item.id}
              type="button"
              className={`menu-item ${item.accent ? 'accent' : ''}`}
              onClick={() => activate(item.id)}
              style={{ animationDelay: `${i * 55}ms` }}
            >
              <span className="menu-index">{String(i + 1).padStart(2, '0')}</span>
              <span className="menu-text">
                <strong>{item.title}</strong>
                <small>{item.sub}</small>
              </span>
              <span className="menu-arrow">›</span>
            </button>
          ))}
        </nav>

        <aside className="menu-car">
          <div className="eyebrow">VÉHICULE SÉLECTIONNÉ</div>
          <h2>
            {car.brand} <span>{car.name}</span>
          </h2>
          <ul className="quick-specs">
            <li>
              <b>{Math.round(tuned.power)}</b>
              <span>ch</span>
            </li>
            <li>
              <b>{zeroToHundred(car, upgrades).toFixed(1)}</b>
              <span>s · 0-100</span>
            </li>
            <li>
              <b>{tuned.topSpeed}</b>
              <span>km/h</span>
            </li>
          </ul>
          <div className="menu-race-line">
            <span>PROCHAINE COURSE</span>
            <strong>{track.name}</strong>
            <small>
              {state.raceConfig.laps} tours · {state.raceConfig.opponents} adversaires
            </small>
          </div>
        </aside>
      </div>

      <footer className="menu-footer">
        <div className="key-hints">
          <span>
            <kbd>Z</kbd>
            <kbd>Q</kbd>
            <kbd>S</kbd>
            <kbd>D</kbd> conduire
          </span>
          <span>
            <kbd>ESPACE</kbd> frein à main
          </span>
          <span>
            <kbd>SHIFT</kbd> nitro
          </span>
          <span>
            <kbd>C</kbd> caméra
          </span>
          <span>
            <kbd>ESC</kbd> pause
          </span>
        </div>
        <div className="menu-stats">
          {state.progress.races} courses · {state.progress.wins} victoires
        </div>
      </footer>
    </div>
  );
}

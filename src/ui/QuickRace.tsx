import { getCar, formatPrice, zeroToHundred, withUpgrades, defaultUpgrades } from '../data/cars';
import { TIME_PRESETS, TRACKS, WEATHER_LABEL, getTrack, type WeatherKind } from '../data/tracks';
import { audio } from '../audio/audio';
import {
  levelFromXp,
  setRaceConfig,
  setScreen,
  setupOf,
  startRace,
  useGame,
  type RaceMode,
} from '../state/store';
import { Btn, Choice, MiniCar, Panel, Slider, useCarPreview, useStudioScene } from './components';

const MODES: Array<{ value: RaceMode; label: string; hint: string }> = [
  { value: 'race', label: 'Course', hint: 'Affronte des adversaires et monte sur le podium.' },
  { value: 'timeattack', label: 'Contre-la-montre', hint: 'Seul sur la piste, bats ton meilleur tour.' },
  { value: 'free', label: 'Conduite libre', hint: 'Explore le circuit sans objectif ni chrono.' },
];

export default function QuickRace() {
  const state = useGame();
  const cfg = state.raceConfig;
  const car = getCar(cfg.carId);
  const track = getTrack(cfg.trackId);
  const setup = setupOf(cfg.carId);
  const upgrades = state.progress.upgrades[cfg.carId] ?? defaultUpgrades();
  const tuned = withUpgrades(car, upgrades);
  const { ref, studio, generation } = useStudioScene('garage', state.settings.quality);
  useCarPreview(studio, car, setup, generation);
  const owned = state.progress.owned.map(getCar);

  const changeMode = (mode: RaceMode) => {
    setRaceConfig({ mode, opponents: mode === 'race' ? Math.max(2, cfg.opponents) : 0, laps: mode === 'free' ? 0 : Math.max(1, cfg.laps) });
  };

  return (
    <div className="screen sub-screen quick-screen">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="back" onClick={() => setScreen('menu')}>
            ‹ MENU
          </button>
          <div>
            <h1>COURSE RAPIDE</h1>
            <p>Configure ta course en quelques secondes</p>
          </div>
        </div>
        <div className="topbar-right">
          <span className="pill">NIVEAU {levelFromXp(state.progress.xp)}</span>
          <span className="credits">{formatPrice(state.progress.credits)}</span>
        </div>
      </header>

      <div className="quick-layout">
        <div className="quick-col">
          <Panel title="Mode de jeu">
            <div className="mode-list">
              {MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  className={`mode-card ${cfg.mode === m.value ? 'active' : ''}`}
                  onClick={() => changeMode(m.value)}
                >
                  <strong>{m.label}</strong>
                  <small>{m.hint}</small>
                </button>
              ))}
            </div>
          </Panel>

          <Panel title="Circuit">
            <div className="track-list">
              {TRACKS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`track-card ${cfg.trackId === t.id ? 'active' : ''}`}
                  onClick={() => setRaceConfig({ trackId: t.id })}
                >
                  <span className="track-name">{t.name}</span>
                  <small>{t.subtitle}</small>
                  <span className="difficulty">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <i key={i} className={i < t.difficulty ? 'on' : ''} />
                    ))}
                  </span>
                </button>
              ))}
            </div>
          </Panel>
        </div>

        <div className="quick-col">
          <Panel title="Voiture">
            <div className="car-choice-list">
              {owned.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`car-choice ${cfg.carId === c.id ? 'active' : ''}`}
                  onClick={() => setRaceConfig({ carId: c.id })}
                >
                  <MiniCar spec={c} />
                  <span>
                    <strong>
                      {c.brand} {c.name}
                    </strong>
                    <small>
                      {c.power} ch · {c.topSpeed} km/h · {zeroToHundred(c, state.progress.upgrades[c.id] ?? defaultUpgrades()).toFixed(1)} s
                    </small>
                  </span>
                </button>
              ))}
            </div>
            <div className="preview-3d" ref={ref} />
            <div className="preview-line">
              <span>
                {car.brand} {car.name}
              </span>
              <b>{Math.round(tuned.power)} ch</b>
            </div>
          </Panel>
        </div>

        <div className="quick-col">
          <Panel title="Réglages">
            <div className="setting">
              <span>Adversaires</span>
              <b>{cfg.opponents}</b>
            </div>
            <Slider
              label="Adversaires"
              min={0}
              max={8}
              value={cfg.opponents}
              onChange={(v) => setRaceConfig({ opponents: v })}
              suffix=" pilotes"
            />
            <Slider
              label="Tours"
              min={cfg.mode === 'free' ? 0 : 1}
              max={6}
              value={cfg.laps}
              onChange={(v) => setRaceConfig({ laps: v })}
              suffix=" tours"
            />
            <Choice
              label="Météo"
              value={cfg.weather}
              onChange={(v) => setRaceConfig({ weather: v })}
              options={(Object.keys(WEATHER_LABEL) as WeatherKind[]).map((w) => ({ value: w, label: WEATHER_LABEL[w] }))}
            />
            <Choice
              label="Heure"
              value={String(cfg.timeOfDay)}
              onChange={(v) => setRaceConfig({ timeOfDay: Number(v) })}
              options={TIME_PRESETS.map((p) => ({ value: String(p.value), label: p.label }))}
            />
            <Slider
              label="Heure de départ"
              min={0}
              max={23}
              value={cfg.timeOfDay}
              onChange={(v) => setRaceConfig({ timeOfDay: v })}
              suffix=" h"
            />
          </Panel>

          <Panel title="Résumé">
            <div className="info-line">
              <span>Circuit</span>
              <b>{track.name}</b>
            </div>
            <div className="info-line">
              <span>Mode</span>
              <b>{MODES.find((m) => m.value === cfg.mode)?.label}</b>
            </div>
            <div className="info-line">
              <span>Départ</span>
              <b>
                {cfg.timeOfDay}h · {WEATHER_LABEL[cfg.weather]}
              </b>
            </div>
            <Btn
              variant="primary"
              wide
              onClick={() => {
                audio.ensure();
                startRace({ carId: cfg.carId, mode: cfg.mode });
              }}
            >
              LANCER LA COURSE
            </Btn>
            <p className="hint">Astuce : SHIFT déclenche la nitro, C change de caméra, ESC met en pause.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}

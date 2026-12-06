import { useEffect, useRef, useState } from 'react';
import { RaceEngine, type RaceHud } from '../game/raceEngine';
import { CAMERA_LABELS, type CameraMode } from '../game/cameraRig';
import Hud from './Hud';
import { Btn } from './components';
import { defaultUpgrades, getCar } from '../data/cars';
import { getTrack } from '../data/tracks';
import {
  finishRace,
  restartRace,
  setScreen,
  setupOf,
  updateSettings,
  useGame,
} from '../state/store';
import { audio } from '../audio/audio';

export default function RaceScreen() {
  const state = useGame();
  const cfg = state.raceConfig;
  const { raceKey, settings, progress } = state;
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<RaceEngine | null>(null);
  const [hud, setHud] = useState<RaceHud | null>(null);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const setup = setupOf(cfg.carId);
    const upgrades = progress.upgrades[cfg.carId] ?? defaultUpgrades();
    audio.ensure();
    let engine: RaceEngine | null = null;
    try {
      engine = new RaceEngine(container, cfg, setup, upgrades, settings, {
        onHud: setHud,
        onPause: setPaused,
        onFinish: (result) => {
          finishRace({
            mode: cfg.mode,
            trackId: cfg.trackId,
            carId: cfg.carId,
            eventId: cfg.eventId,
            opponents: cfg.opponents,
            finished: result.finished,
            position: result.position,
            totalTime: result.totalTime,
            bestLap: result.bestLap,
            laps: result.laps,
          });
        },
      });
      engineRef.current = engine;
    } catch (err) {
      console.error(err);
      setError("Impossible d'initialiser le rendu 3D (WebGL indisponible).");
    }
    return () => {
      engine?.dispose();
      engineRef.current = null;
      setHud(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raceKey]);

  const resume = () => {
    engineRef.current?.setPaused(false);
    setPaused(false);
  };
  const pause = () => {
    engineRef.current?.setPaused(true);
    setPaused(true);
  };

  const car = getCar(cfg.carId);
  const track = getTrack(cfg.trackId);

  return (
    <div className="race-screen">
      <div className="race-canvas" ref={containerRef} />
      {hud && <Hud hud={hud} />}

      <div className="race-topbar">
        <span className="race-track">{track.name}</span>
        <span className="race-car">
          {car.brand} {car.name}
        </span>
        <button type="button" className="race-pause-btn" onClick={() => (paused ? resume() : pause())}>
          {paused ? 'REPRENDRE' : 'PAUSE'}
        </button>
      </div>

      {paused && (
        <div className="overlay">
          <div className="pause-panel">
            <span className="eyebrow">COURSE EN PAUSE</span>
            <h2>{track.name}</h2>
            <p>
              {car.brand} {car.name} · {cfg.mode === 'career' ? 'Carrière' : cfg.mode === 'timeattack' ? 'Contre-la-montre' : cfg.mode === 'free' ? 'Conduite libre' : 'Course'}
            </p>
            <div className="pause-actions">
              <Btn variant="primary" wide onClick={resume}>
                REPRENDRE
              </Btn>
              <Btn variant="flat" wide onClick={restartRace}>
                RECOMMENCER
              </Btn>
              <Btn variant="ghost" wide onClick={() => setScreen('menu')}>
                QUITTER AU MENU
              </Btn>
            </div>
            <div className="pause-section">
              <span className="eyebrow">CAMÉRA</span>
              <div className="chip-grid">
                {(Object.keys(CAMERA_LABELS) as CameraMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`chip ${hud?.camMode === mode ? 'active' : ''}`}
                    onClick={() => engineRef.current?.setCamera(mode)}
                  >
                    {CAMERA_LABELS[mode]}
                  </button>
                ))}
              </div>
            </div>
            <div className="pause-section">
              <span className="eyebrow">AFFICHAGE</span>
              <div className="chip-grid">
                <button
                  type="button"
                  className={`chip ${settings.quality === 'low' ? 'active' : ''}`}
                  onClick={() => updateSettings({ quality: 'low' })}
                >
                  Qualité faible
                </button>
                <button
                  type="button"
                  className={`chip ${settings.quality === 'medium' ? 'active' : ''}`}
                  onClick={() => updateSettings({ quality: 'medium' })}
                >
                  Moyenne
                </button>
                <button
                  type="button"
                  className={`chip ${settings.quality === 'high' ? 'active' : ''}`}
                  onClick={() => updateSettings({ quality: 'high' })}
                >
                  Élevée
                </button>
              </div>
              <p className="hint">Le changement de qualité s’applique à la prochaine course.</p>
            </div>
            <div className="pause-hints">
              <span>
                <kbd>Z</kbd> accélérer
              </span>
              <span>
                <kbd>S</kbd> freiner
              </span>
              <span>
                <kbd>Q</kbd>
                <kbd>D</kbd> tourner
              </span>
              <span>
                <kbd>ESPACE</kbd> frein à main
              </span>
              <span>
                <kbd>C</kbd> caméra
              </span>
              <span>
                <kbd>R</kbd> réapparaître
              </span>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="overlay">
          <div className="pause-panel">
            <h2>Erreur de rendu</h2>
            <p>{error}</p>
            <Btn variant="primary" wide onClick={() => setScreen('menu')}>
              RETOUR AU MENU
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect } from 'react';
import { getCar, formatPrice } from '../data/cars';
import { getTrack } from '../data/tracks';
import { levelFromXp, openGarage, restartRace, setScreen, useGame } from '../state/store';
import { Btn, formatTime } from './components';

export default function Results() {
  const state = useGame();
  const result = state.lastResult;

  useEffect(() => {
    if (!result) setScreen('menu');
  }, [result]);

  if (!result) return null;
  const car = getCar(result.carId);
  const track = getTrack(result.trackId);
  const podium = result.position <= 3;
  const level = levelFromXp(state.progress.xp);

  return (
    <div className="screen results-screen">
      <div className="results-bg" />
      <div className="results-panel">
        <span className="eyebrow">RÉSULTAT DE LA COURSE</span>
        <div className={`result-position p${result.position}`}>{result.finished ? `P${result.position}` : 'ABANDON'}</div>
        <h1>{podium && result.finished ? 'Podium !' : result.finished ? 'Course terminée' : 'Course interrompue'}</h1>
        <p className="result-sub">
          {track.name} · {car.brand} {car.name}
        </p>

        <div className="result-grid">
          <div>
            <small>TEMPS TOTAL</small>
            <b>{formatTime(result.totalTime)}</b>
          </div>
          <div>
            <small>MEILLEUR TOUR</small>
            <b>{result.bestLap > 0 ? formatTime(result.bestLap) : '—'}</b>
          </div>
          <div>
            <small>TOURS</small>
            <b>{result.laps}</b>
          </div>
          <div>
            <small>NIVEAU</small>
            <b>{level}</b>
          </div>
        </div>

        <div className="rewards">
          <div>
            <small>CRÉDITS</small>
            <b>+{formatPrice(result.credits)}</b>
          </div>
          <div>
            <small>EXPÉRIENCE</small>
            <b>+{result.xp} XP</b>
          </div>
        </div>
        {result.newBestLap && <div className="record-badge">NOUVEAU RECORD DE TOUR</div>}
        {result.levelUp && <div className="record-badge level">NIVEAU SUPÉRIEUR !</div>}

        <div className="result-actions">
          <Btn variant="primary" onClick={restartRace}>
            REJOUER
          </Btn>
          <Btn variant="flat" onClick={() => setScreen('quickrace')}>
            AUTRE COURSE
          </Btn>
          <Btn variant="ghost" onClick={() => openGarage('cars')}>
            GARAGE
          </Btn>
          <Btn variant="ghost" onClick={() => setScreen('menu')}>
            MENU
          </Btn>
        </div>
      </div>
    </div>
  );
}

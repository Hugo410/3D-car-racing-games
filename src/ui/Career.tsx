import { formatPrice, getCar } from '../data/cars';
import { CAREER_EVENTS } from '../data/career';
import { getTrack } from '../data/tracks';
import { audio } from '../audio/audio';
import {
  levelFromXp,
  setScreen,
  setupOf,
  startRace,
  useGame,
  xpForLevel,
  openGarage,
} from '../state/store';
import { Btn, MiniCar, useCarPreview, useStudioScene } from './components';

export default function Career() {
  const state = useGame();
  const level = levelFromXp(state.progress.xp);
  const nextXp = xpForLevel(level);
  const prevXp = xpForLevel(level - 1);
  const pct = Math.min(100, ((state.progress.xp - prevXp) / Math.max(1, nextXp - prevXp)) * 100);
  const car = getCar(state.selectedCar);
  const setup = setupOf(state.selectedCar);
  const { ref, studio, generation } = useStudioScene('showcase', state.settings.quality);
  useCarPreview(studio, car, setup, generation);
  const completed = Object.values(state.progress.career).filter((c) => c.completed).length;

  return (
    <div className="screen sub-screen career-screen">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="back" onClick={() => setScreen('menu')}>
            ‹ MENU
          </button>
          <div>
            <h1>MODE CARRIÈRE</h1>
            <p>
              {completed}/{CAREER_EVENTS.length} épreuves remportées · Niveau {level}
            </p>
          </div>
        </div>
        <div className="topbar-right">
          <span className="credits">{formatPrice(state.progress.credits)}</span>
          <Btn variant="flat" onClick={() => openGarage('cars')}>
            GARAGE
          </Btn>
        </div>
      </header>

      <div className="career-layout">
        <div className="career-main">
          <div className="career-progress">
            <div>
              <span className="eyebrow">PROGRESSION</span>
              <h2>Niveau {level}</h2>
            </div>
            <div className="career-xp">
              <div className="xp-track big">
                <i style={{ width: `${pct}%` }} />
              </div>
              <small>
                {state.progress.xp} / {nextXp} XP
              </small>
            </div>
            <div className="career-counts">
              <div>
                <b>{state.progress.races}</b>
                <span>courses</span>
              </div>
              <div>
                <b>{state.progress.wins}</b>
                <span>victoires</span>
              </div>
              <div>
                <b>{state.progress.owned.length}</b>
                <span>voitures</span>
              </div>
            </div>
          </div>

          <div className="event-grid">
            {CAREER_EVENTS.map((event) => {
              const record = state.progress.career[event.id];
              const locked = level < event.level;
              const track = getTrack(event.trackId);
              return (
                <article key={event.id} className={`event-card ${locked ? 'locked' : ''} ${record?.completed ? 'done' : ''}`}>
                  {record?.completed && <span className="badge-done">TERMINÉ</span>}
                  <span className="event-level">NIVEAU {event.level}</span>
                  <h3>{event.name}</h3>
                  <p>{event.description}</p>
                  <div className="event-meta">
                    <span>{track.name}</span>
                    <span>
                      {event.laps} tours · {event.opponents} adversaires
                    </span>
                    <span>
                      {event.timeOfDay}h · {event.weather === 'rain' ? 'pluie' : event.weather === 'fog' ? 'brouillard' : 'sec'}
                    </span>
                  </div>
                  <div className="event-rewards">
                    <span>{formatPrice(event.reward)}</span>
                    <span>+{event.xp} XP</span>
                  </div>
                  {record && <small className="event-best">Meilleure place : P{record.bestPosition}</small>}
                  <Btn
                    variant={locked ? 'flat' : 'primary'}
                    wide
                    disabled={locked}
                    onClick={() => {
                      audio.ensure();
                      startRace({
                        mode: 'career',
                        eventId: event.id,
                        trackId: event.trackId,
                        carId: state.selectedCar,
                        laps: event.laps,
                        opponents: event.opponents,
                        timeOfDay: event.timeOfDay,
                        weather: event.weather,
                      });
                    }}
                  >
                    {locked ? `Niveau ${event.level} requis` : 'PRENDRE LE DÉPART'}
                  </Btn>
                </article>
              );
            })}
          </div>
        </div>

        <aside className="career-side">
          <div className="career-car-3d" ref={ref} />
          <div className="career-car-info">
            <MiniCar spec={car} big />
            <div>
              <span className="eyebrow">VOITURE ENGAGÉE</span>
              <h3>
                {car.brand} {car.name}
              </h3>
              <p>
                {car.power} ch · {car.topSpeed} km/h
              </p>
            </div>
          </div>
          <Btn wide variant="flat" onClick={() => openGarage('cars')}>
            CHANGER DE VOITURE
          </Btn>
          <div className="career-tip">
            <span className="eyebrow">CONSEIL</span>
            <p>Les épreuves se débloquent avec le niveau. Terminer une course rapporte toujours de l’expérience, même hors podium.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

import { useMemo } from 'react';
import {
  CARS,
  MAX_UPGRADE,
  UPGRADE_COST,
  UPGRADE_LABEL,
  defaultUpgrades,
  formatPrice,
  getCar,
  zeroToHundred,
  withUpgrades,
  type Upgrades,
} from '../data/cars';
import {
  buyCar,
  buyUpgrade,
  chooseCar,
  isOwned,
  levelFromXp,
  selectCar,
  setCarSetup,
  setScreen,
  setupOf,
  update,
  useGame,
} from '../state/store';
import { GLASS_TINTS, PAINTS, RIM_STYLES, SPOILERS } from '../engine/carModel';
import { Btn, MiniCar, Panel, StatBar, useCarPreview, useStudioScene } from './components';

const paintHex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export default function Garage() {
  const state = useGame();
  const { progress, settings } = state;
  const viewCar = state.selectedCar;
  const car = getCar(viewCar);
  const owned = isOwned(viewCar);
  const setup = setupOf(viewCar);
  const upgrades = progress.upgrades[viewCar] ?? defaultUpgrades();
  const tuned = withUpgrades(car, upgrades);
  const { ref, studio, generation } = useStudioScene('garage', settings.quality);
  useCarPreview(studio, car, setup, generation);

  const sorted = useMemo(
    () =>
      [...CARS].sort((a, b) => {
        const oa = progress.owned.includes(a.id) ? 0 : 1;
        const ob = progress.owned.includes(b.id) ? 0 : 1;
        if (oa !== ob) return oa - ob;
        return a.price - b.price;
      }),
    [progress.owned],
  );

  return (
    <div className="screen sub-screen garage-screen">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="back" onClick={() => setScreen('menu')}>
            ‹ MENU
          </button>
          <div>
            <h1>GARAGE</h1>
            <p>Atelier de personnalisation et de préparation</p>
          </div>
        </div>
        <div className="topbar-right">
          <span className="pill">NIVEAU {levelFromXp(progress.xp)}</span>
          <span className="credits">{formatPrice(progress.credits)}</span>
        </div>
      </header>

      <div className="garage-layout">
        <aside className="car-list">
          <div className="list-head">
            <span>VÉHICULES</span>
            <small>
              {progress.owned.length}/{CARS.length} possédés
            </small>
          </div>
          <div className="car-list-scroll">
            {sorted.map((c) => {
              const has = progress.owned.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`car-row ${viewCar === c.id ? 'active' : ''} ${has ? '' : 'locked'}`}
                  onClick={() => selectCar(c.id)}
                >
                  <MiniCar spec={c} />
                  <span className="car-row-text">
                    <strong>
                      {c.brand} {c.name}
                    </strong>
                    <small>
                      {c.power} ch · {c.topSpeed} km/h
                    </small>
                  </span>
                  {has ? <span className="own-dot" title="Possédé" /> : <span className="car-price">{formatPrice(c.price)}</span>}
                </button>
              );
            })}
          </div>
        </aside>

        <section className="garage-stage">
          <div className="stage-3d" ref={ref} />
          <div className="stage-caption">
            <span>{car.brand.toUpperCase()}</span>
            <h2>{car.name}</h2>
            <small>
              Glisser pour tourner · molette pour zoomer · {SPOILERS[setup.spoiler % SPOILERS.length]} · {RIM_STYLES[setup.wheels % RIM_STYLES.length]}
            </small>
          </div>
          <div className="stage-actions">
            {owned ? (
              <Btn
                variant={state.raceConfig.carId === car.id ? 'primary' : 'flat'}
                onClick={() => chooseCar(car.id)}
                disabled={state.raceConfig.carId === car.id}
              >
                {state.raceConfig.carId === car.id ? '✓ Voiture de course' : 'Utiliser en course'}
              </Btn>
            ) : (
              <Btn variant="primary" onClick={() => buyCar(car.id)} disabled={progress.credits < car.price}>
                Acheter · {formatPrice(car.price)}
              </Btn>
            )}
          </div>
        </section>

        <aside className="garage-panel">
          <div className="tabs">
            {(
              [
                ['cars', 'Fiche'],
                ['look', 'Apparence'],
                ['perf', 'Performance'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={state.garageTab === id ? 'active' : ''}
                onClick={() => update({ garageTab: id })}
              >
                {label}
              </button>
            ))}
          </div>

          {state.garageTab === 'cars' && (
            <div className="panel-scroll">
              <Panel title="Caractéristiques">
                <div className="spec-grid">
                  <div>
                    <small>MOTEUR</small>
                    <b>{Math.round(tuned.power)} ch</b>
                  </div>
                  <div>
                    <small>POIDS</small>
                    <b>{car.mass} kg</b>
                  </div>
                  <div>
                    <small>0-100</small>
                    <b>{zeroToHundred(car, upgrades).toFixed(1)} s</b>
                  </div>
                  <div>
                    <small>V-MAX</small>
                    <b>{tuned.topSpeed} km/h</b>
                  </div>
                </div>
                <div className="bars">
                  <StatBar label="Adhérence" value={tuned.grip * 100} max={112} />
                  <StatBar label="Agilité" value={tuned.handling * 100} max={112} accent="cyan" />
                  <StatBar label="Freinage" value={tuned.brakes * 100} max={100} accent="orange" />
                </div>
              </Panel>
              <Panel title="État">
                <div className="info-line">
                  <span>Catégorie</span>
                  <b>{car.style.toUpperCase()}</b>
                </div>
                <div className="info-line">
                  <span>Propriétaire</span>
                  <b>{owned ? 'Oui' : 'Non'}</b>
                </div>
                <div className="info-line">
                  <span>Meilleur tour</span>
                  <b>
                    {Object.entries(progress.bestLaps)
                      .filter(([k]) => k.endsWith(`:${car.id}`))
                      .map(([, v]) => `${v.toFixed(2)} s`)[0] ?? '—'}
                  </b>
                </div>
              </Panel>
            </div>
          )}

          {state.garageTab === 'look' && (
            <div className="panel-scroll">
              <Panel title="Peinture">
                <div className="swatches">
                  {PAINTS.map((p) => (
                    <button
                      key={p.color}
                      type="button"
                      title={p.name}
                      className={setup.paint === p.color ? 'active' : ''}
                      style={{ background: paintHex(p.color) }}
                      onClick={() => setCarSetup(viewCar, { paint: p.color })}
                    />
                  ))}
                </div>
                <div className="paint-name">{PAINTS.find((p) => p.color === setup.paint)?.name ?? 'Personnalisée'}</div>
              </Panel>
              <Panel title="Jantes">
                <div className="chip-grid">
                  {RIM_STYLES.map((label, i) => (
                    <button
                      key={label}
                      type="button"
                      className={`chip ${setup.wheels === i ? 'active' : ''}`}
                      onClick={() => setCarSetup(viewCar, { wheels: i })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Panel>
              <Panel title="Vitres teintées">
                <div className="chip-grid">
                  {GLASS_TINTS.map((g, i) => (
                    <button
                      key={g.name}
                      type="button"
                      className={`chip ${setup.glass === i ? 'active' : ''}`}
                      onClick={() => setCarSetup(viewCar, { glass: i })}
                    >
                      <i className="tint" style={{ background: paintHex(g.color), opacity: g.opacity + 0.3 }} />
                      {g.name}
                    </button>
                  ))}
                </div>
              </Panel>
              <Panel title="Aérodynamique">
                <div className="chip-grid">
                  {SPOILERS.map((s, i) => (
                    <button
                      key={s}
                      type="button"
                      className={`chip ${setup.spoiler === i ? 'active' : ''}`}
                      onClick={() => setCarSetup(viewCar, { spoiler: i })}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </Panel>
              <p className="hint">Les modifications sont enregistrées immédiatement sur ce véhicule.</p>
            </div>
          )}

          {state.garageTab === 'perf' && (
            <div className="panel-scroll">
              {(Object.keys(UPGRADE_LABEL) as Array<keyof Upgrades>).map((key) => {
                const lvl = upgrades[key];
                const cost = lvl < MAX_UPGRADE ? UPGRADE_COST[lvl] : 0;
                return (
                  <Panel key={key} title={UPGRADE_LABEL[key]}>
                    <div className="upgrade-row">
                      <div className="pips">
                        {Array.from({ length: MAX_UPGRADE }).map((_, i) => (
                          <i key={i} className={i < lvl ? 'on' : ''} />
                        ))}
                      </div>
                      <span className="lvl">Niv. {lvl}</span>
                    </div>
                    {lvl < MAX_UPGRADE ? (
                      <Btn variant="flat" wide onClick={() => buyUpgrade(viewCar, key)} disabled={!owned || progress.credits < cost}>
                        Améliorer · {formatPrice(cost)}
                      </Btn>
                    ) : (
                      <div className="maxed">Niveau maximum atteint</div>
                    )}
                  </Panel>
                );
              })}
              <p className="hint">Les améliorations s’appliquent instantanément en course (puissance, freins, boîte, pneus).</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

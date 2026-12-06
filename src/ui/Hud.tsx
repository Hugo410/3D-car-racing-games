import { useEffect, useRef } from 'react';
import type { RaceHud } from '../game/raceEngine';
import { CAMERA_LABELS } from '../game/cameraRig';
import { formatTime } from './components';

const WEATHER_LABEL: Record<string, string> = { clear: 'Sec', rain: 'Pluie', fog: 'Brouillard' };

function Minimap({ hud }: { hud: RaceHud }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    hud.map.outline.forEach(([x, y], i) => {
      const px = x * size;
      const py = y * size;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = 'rgba(102, 214, 255, 0.95)';
    for (const [x, y] of hud.map.ai) {
      ctx.beginPath();
      ctx.arc(x * size, y * size, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff6a24';
    ctx.shadowColor = '#ff6a24';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(hud.map.player[0] * size, hud.map.player[1] * size, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }, [hud.map]);
  return <canvas className="minimap" ref={ref} width={200} height={200} />;
}

function Sector({ label, value }: { label: string; value: string }) {
  return (
    <div className="sector">
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
}

export default function Hud({ hud }: { hud: RaceHud }) {
  const speedPct = Math.min(1, hud.speed / 400);
  const rpmPct = Math.min(1, hud.rpm / 8200);
  const countdown = Math.ceil(hud.countdown);
  const clock = new Date(0, 0, 0, Math.floor(hud.timeOfDay), Math.floor((hud.timeOfDay % 1) * 60));

  return (
    <div className="hud">
      <div className="hud-top-left">
        <div className="position-box">
          <small>POSITION</small>
          <div>
            <b>P{hud.position}</b>
            <span>/{hud.total}</span>
          </div>
        </div>
        <div className="lap-box">
          <small>TOUR</small>
          <b>{hud.laps > 0 ? `${Math.min(hud.lap, hud.laps)}/${hud.laps}` : 'LIBRE'}</b>
        </div>
      </div>

      <div className="hud-top-center">
        <div className="time-main">
          <small>TEMPS</small>
          <b>{formatTime(hud.time)}</b>
        </div>
        <div className="time-sub">
          <span>Tour {formatTime(hud.lapTime)}</span>
          <span>Meilleur {hud.bestLap > 0 ? formatTime(hud.bestLap) : '—'}</span>
        </div>
      </div>

      <div className="hud-top-right">
        <div className="weather-box">
          <span className="clock">
            {String(clock.getHours()).padStart(2, '0')}:{String(clock.getMinutes()).padStart(2, '0')}
          </span>
          <span>{hud.night > 0.5 ? 'Nuit' : 'Jour'}</span>
          <span className={`weather-dot ${hud.night > 0.5 ? 'night' : ''}`} />
        </div>
        <div className="cam-box">
          <small>CAMÉRA · C</small>
          <b>{CAMERA_LABELS[hud.camMode]}</b>
        </div>
      </div>

      <div className="hud-bottom-left">
        <div className="speedo">
          <svg viewBox="0 0 200 200">
            <defs>
              <linearGradient id="speedGrad" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#ff5a1f" />
                <stop offset="65%" stopColor="#ffa63d" />
                <stop offset="100%" stopColor="#ffe9a8" />
              </linearGradient>
            </defs>
            <circle className="gauge-bg" cx="100" cy="100" r="86" />
            <circle
              className="gauge-fill"
              cx="100"
              cy="100"
              r="86"
              strokeDasharray={`${speedPct * 405} 540`}
              transform="rotate(135 100 100)"
            />
          </svg>
          <div className="speed-text">
            <b>{Math.round(hud.speed)}</b>
            <span>km/h</span>
          </div>
          <div className="gear-badge">{hud.gear === -1 ? 'R' : hud.gear}</div>
        </div>
        <div className="rpm">
          <div className="rpm-bar">
            <i style={{ width: `${rpmPct * 100}%` }} className={rpmPct > 0.86 ? 'red' : rpmPct > 0.7 ? 'warm' : ''} />
          </div>
          <div className="rpm-labels">
            <span>{Math.round(hud.rpm / 1000)}k tr/min</span>
            <span>{Math.round(hud.damage)}% dégâts</span>
          </div>
          <div className="boost-bar">
            <span>NITRO</span>
            <div>
              <i style={{ width: `${hud.boost}%` }} />
            </div>
          </div>
        </div>
      </div>

      <div className="hud-bottom-right">
        <Minimap hud={hud} />
        <div className="hud-tags">
          <span>SHIFT nitro</span>
          <span>ESPACE frein à main</span>
        </div>
      </div>

      {hud.countdown > 0 && (
        <div className="countdown">
          <span key={countdown}>{countdown > 0 ? countdown : 'GO'}</span>
        </div>
      )}
      {hud.countdown > 0 && <div className="countdown-hint">Prépare-toi · Z pour accélérer</div>}
      {hud.wrongWay && <div className="wrong-way">⚠ MAUVAISE DIRECTION</div>}
      {hud.damage > 65 && <div className="damage-warning">MOTEUR ENDOMMAGÉ · {Math.round(hud.damage)}%</div>}
      {hud.speed > 180 && <div className="vignette-speed" style={{ opacity: Math.min(0.65, (hud.speed - 180) / 220) }} />}
    </div>
  );
}

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Quality } from '../state/store';
import { StudioScene } from '../engine/studio';
import type { CarSpec } from '../data/cars';
import type { CarSetup } from '../state/store';

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${m}:${s.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
}

export function Btn({
  children,
  onClick,
  variant = 'ghost',
  disabled,
  wide,
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'ghost' | 'danger' | 'flat';
  disabled?: boolean;
  wide?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`btn btn-${variant} ${wide ? 'btn-wide' : ''} ${className}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function Panel({ title, actions, children, className = '' }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${className}`}>
      {(title || actions) && (
        <header className="panel-head">
          {title && <h2>{title}</h2>}
          {actions}
        </header>
      )}
      <div className="panel-body">{children}</div>
    </section>
  );
}

export function StatBar({ label, value, max, accent = 'orange', note }: { label: string; value: number; max: number; accent?: 'orange' | 'cyan' | 'red'; note?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="statbar">
      <div className="statbar-top">
        <span>{label}</span>
        <b>
          {Math.round(value)}
          {note ? <small> {note}</small> : null}
        </b>
      </div>
      <div className="statbar-track">
        <i className={`accent-${accent}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Choice<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <div className="choice">
      {label && <span className="choice-label">{label}</span>}
      <div className="choice-row">
        {options.map((o) => (
          <button
            type="button"
            key={o.value}
            className={`chip ${value === o.value ? 'active' : ''}`}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Slider({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
  suffix,
}: {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (v: number) => void;
  suffix?: string;
}) {
  return (
    <label className="slider">
      <span>
        {label}
        <b>
          {value}
          {suffix ?? ''}
        </b>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className={`toggle ${value ? 'on' : ''}`} onClick={() => onChange(!value)}>
      <span>{label}</span>
      <i>
        <b />
      </i>
    </button>
  );
}

export function MiniCar({ spec, big }: { spec: CarSpec; big?: boolean }) {
  return (
    <span className={`mini-car ${big ? 'big' : ''}`} style={{ background: `linear-gradient(135deg, #${spec.color.toString(16).padStart(6, '0')}55, #0c0f14)` }}>
      <em>{spec.brand.slice(0, 1)}</em>
    </span>
  );
}

/** Crée (et détruit) la scène 3D de présentation dans un conteneur. */
export function useStudioScene(mode: 'showcase' | 'garage', quality: Quality) {
  const ref = useRef<HTMLDivElement>(null);
  const studio = useRef<StudioScene | null>(null);
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const s = new StudioScene(ref.current, { mode, quality });
    studio.current = s;
    setGeneration((g) => g + 1);
    return () => {
      s.dispose();
      studio.current = null;
    };
  }, [mode, quality]);
  return { ref, studio, generation };
}

export function useCarPreview(
  studio: React.RefObject<StudioScene | null>,
  spec: CarSpec,
  setup: CarSetup,
  generation: number,
) {
  useEffect(() => {
    const s = studio.current;
    if (!s) return;
    const id = window.setTimeout(() => s.setCar(spec, setup), 0);
    return () => window.clearTimeout(id);
  }, [studio, spec, setup, generation]);
}

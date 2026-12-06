import * as THREE from 'three';

/** Textures générées en canvas : aucun asset externe, chargement instantané. */
const cache = new Map<string, THREE.Texture>();

function make(key: string, size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void, repeat = 1): THREE.Texture {
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

const rnd = (() => {
  let seed = 1337;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
})();

export function asphaltTexture(): THREE.Texture {
  return make('asphalt', 512, (ctx, s) => {
    ctx.fillStyle = '#2c2f34';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 14000; i++) {
      const v = 30 + Math.floor(rnd() * 45);
      ctx.fillStyle = `rgba(${v},${v},${v + 3},${0.25 + rnd() * 0.45})`;
      const r = rnd() * 2.2;
      ctx.fillRect(rnd() * s, rnd() * s, r, r);
    }
    for (let i = 0; i < 30; i++) {
      ctx.strokeStyle = `rgba(12,12,14,${0.15 + rnd() * 0.2})`;
      ctx.lineWidth = 0.7 + rnd();
      ctx.beginPath();
      let x = rnd() * s;
      let y = rnd() * s;
      ctx.moveTo(x, y);
      for (let j = 0; j < 6; j++) {
        x += (rnd() - 0.5) * 60;
        y += (rnd() - 0.5) * 60;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
}

export function grassTexture(): THREE.Texture {
  return make('grass', 256, (ctx, s) => {
    ctx.fillStyle = '#3f5a2c';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 9000; i++) {
      const g = 60 + Math.floor(rnd() * 60);
      ctx.fillStyle = `rgba(${Math.floor(g * 0.6)},${g},${Math.floor(g * 0.4)},${0.2 + rnd() * 0.4})`;
      ctx.fillRect(rnd() * s, rnd() * s, 1.4, 1.4 + rnd() * 2);
    }
  });
}

/** Façade d'immeuble avec fenêtres allumées (sert aussi de carte émissive). */
export function facadeTexture(): THREE.Texture {
  return make('facade', 256, (ctx, s) => {
    ctx.fillStyle = '#191c22';
    ctx.fillRect(0, 0, s, s);
    const cols = 8;
    const rows = 12;
    const cw = s / cols;
    const ch = s / rows;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const lit = rnd() > 0.45;
        ctx.fillStyle = lit ? `rgba(255,226,168,${0.5 + rnd() * 0.5})` : 'rgba(58,70,88,0.85)';
        ctx.fillRect(x * cw + cw * 0.18, y * ch + ch * 0.18, cw * 0.64, ch * 0.5);
        ctx.fillStyle = 'rgba(10,12,16,0.55)';
        ctx.fillRect(x * cw + cw * 0.18, y * ch + ch * 0.55, cw * 0.64, ch * 0.08);
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= cols; x++) {
      ctx.beginPath();
      ctx.moveTo(x * cw, 0);
      ctx.lineTo(x * cw, s);
      ctx.stroke();
    }
  });
}

export function cloudTexture(): THREE.Texture {
  const key = 'cloud';
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function glowTexture(): THREE.Texture {
  const key = 'glow';
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function checkerTexture(): THREE.Texture {
  const key = 'checker';
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#f2f4f7' : '#15171b';
      ctx.fillRect(x * 16, y * 16, 16, 16);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  cache.set(key, tex);
  return tex;
}

/** Bande de bitume humide : reflets plus marqués. */
export function wetnessOverlay(): THREE.Texture {
  return make('wet', 256, (ctx, s) => {
    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = `rgba(180,205,230,${0.04 + rnd() * 0.09})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * s, rnd() * s, 6 + rnd() * 26, 2 + rnd() * 6, rnd() * 3.14, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

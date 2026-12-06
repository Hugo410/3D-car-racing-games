/**
 * Audio 100 % synthétisé (aucun fichier externe) :
 * moteur piloté par le régime, pneus, vent, chocs, musique de menu.
 */
class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private engineOsc: OscillatorNode[] = [];
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private volume = 0.7;
  private musicEnabled = true;
  private engineRunning = false;

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicEnabled ? 0.16 : 0;
    this.musicGain.connect(this.master);

    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
  }

  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v / 100));
    if (this.master) this.master.gain.setTargetAtTime(this.volume, this.ctx!.currentTime, 0.05);
  }

  setMusic(on: boolean) {
    this.musicEnabled = on;
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx!.currentTime, 0.2);
  }

  /* --------------------------------------------------------------- moteur */
  startEngine() {
    this.ensure();
    if (!this.ctx || !this.master || this.engineRunning) return;
    this.engineRunning = true;
    const ctx = this.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.Q.value = 2.2;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    filter.connect(gain);
    gain.connect(this.master);
    this.engineFilter = filter;
    this.engineGain = gain;

    const base = ctx.createOscillator();
    base.type = 'sawtooth';
    base.frequency.value = 60;
    const sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 30;
    const whine = ctx.createOscillator();
    whine.type = 'triangle';
    whine.frequency.value = 120;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.4;
    for (const [osc, g] of [
      [base, 1],
      [sub, 0.45],
      [whine, 0.18],
    ] as Array<[OscillatorNode, number]>) {
      const og = ctx.createGain();
      og.gain.value = g;
      osc.connect(og);
      og.connect(filter);
      osc.start();
      this.engineOsc.push(osc);
    }
    sub.connect(subGain);

    // pneus
    const tire = this.createNoise(1400, 1.4);
    this.tireGain = tire;
    // vent
    const wind = this.createNoise(420, 0.4);
    this.windGain = wind;
  }

  private createNoise(freq: number, q: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer!;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master!);
    src.start();
    return gain;
  }

  updateEngine(rpm: number, throttle: number, speedKmh: number, slip: number, active: boolean) {
    if (!this.ctx || !this.engineRunning || !this.engineGain || !this.engineFilter) return;
    const t = this.ctx.currentTime;
    const f = 28 + (rpm / 8200) * 130;
    this.engineOsc[0]?.frequency.setTargetAtTime(f, t, 0.05);
    this.engineOsc[1]?.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    this.engineOsc[2]?.frequency.setTargetAtTime(f * 2.02, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(420 + (rpm / 8200) * 2600 + throttle * 500, t, 0.08);
    this.engineGain.gain.setTargetAtTime(active ? 0.045 + throttle * 0.05 + (rpm / 8200) * 0.03 : 0.02, t, 0.1);
    if (this.tireGain) this.tireGain.gain.setTargetAtTime(Math.min(0.09, slip * 0.12), t, 0.05);
    if (this.windGain) this.windGain.gain.setTargetAtTime(Math.min(0.05, (speedKmh / 320) * 0.06), t, 0.2);
  }

  stopEngine() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineOsc.forEach((o) => {
      try {
        o.stop(t + 0.1);
      } catch {
        /* déjà arrêté */
      }
    });
    this.engineOsc = [];
    this.engineGain?.gain.setTargetAtTime(0, t, 0.05);
    this.tireGain?.gain.setTargetAtTime(0, t, 0.05);
    this.windGain?.gain.setTargetAtTime(0, t, 0.05);
    this.engineGain = null;
    this.engineFilter = null;
    this.tireGain = null;
    this.windGain = null;
    this.engineRunning = false;
  }

  impact(strength: number) {
    this.ensure();
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(Math.min(0.4, 0.08 + strength * 0.3), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.4);
  }

  /* --------------------------------------------------------------- musique */
  startMusic() {
    this.ensure();
    if (!this.ctx || this.musicTimer !== null) return;
    const notes = [55, 82.4, 110, 146.8, 110, 82.4, 65.4, 98];
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || !this.musicEnabled) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const note = notes[this.musicStep % notes.length];
      this.musicStep++;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = note * 2;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.35, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.65);
      if (this.musicStep % 4 === 1) {
        const bass = ctx.createOscillator();
        bass.type = 'sine';
        bass.frequency.value = note;
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.0001, now);
        bg.gain.exponentialRampToValueAtTime(0.4, now + 0.05);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
        bass.connect(bg);
        bg.connect(this.musicGain);
        bass.start(now);
        bass.stop(now + 1.3);
      }
    }, 420);
  }

  stopMusic() {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const audio = new GameAudio();

// Audio: efectos sintetizados (cero archivos), motor continuo, voces y música cargadas en diferido.

type Wave = 'sine' | 'square' | 'saw' | 'tri' | 'noise';
interface Tone {
  f: number; // frecuencia inicial (Hz)
  f2?: number; // frecuencia final (slide)
  d: number; // duración (s)
  w?: Wave;
  a?: number; // ataque
  v?: number; // volumen
  trem?: number; // trémolo (Hz)
  at?: number; // retraso dentro del efecto (s)
  lp?: number; // filtro paso bajo simple (0..1, menor = más oscuro)
}

const SFX: Record<string, Tone[]> = {
  timbre: [{ f: 920, d: 0.42, w: 'square', v: 0.22, trem: 28, lp: 0.35 }],
  pito: [
    { f: 392, d: 0.38, w: 'saw', v: 0.18, lp: 0.25 },
    { f: 494, d: 0.38, w: 'saw', v: 0.16, lp: 0.25 },
  ],
  frenazo: [{ f: 0, d: 0.45, w: 'noise', v: 0.12, lp: 0.9 }, { f: 2400, f2: 1900, d: 0.4, w: 'sine', v: 0.05 }],
  golpe: [{ f: 0, d: 0.25, w: 'noise', v: 0.4, lp: 0.15 }, { f: 140, f2: 40, d: 0.3, w: 'sine', v: 0.5 }],
  moneda: [{ f: 1568, d: 0.08, w: 'square', v: 0.09, lp: 0.5 }, { f: 2093, d: 0.18, w: 'square', v: 0.09, lp: 0.5, at: 0.07 }],
  descuento: [{ f: 220, f2: 180, d: 0.08, w: 'square', v: 0.06, lp: 0.3 }],
  multa: [{ f: 330, d: 0.15, w: 'square', v: 0.12, lp: 0.4 }, { f: 247, d: 0.3, w: 'square', v: 0.12, lp: 0.4, at: 0.16 }],
  atraco: [{ f: 600, f2: 90, d: 0.9, w: 'saw', v: 0.18, lp: 0.3 }, { f: 0, d: 0.3, w: 'noise', v: 0.3, lp: 0.2 }],
  charco: [{ f: 0, d: 0.35, w: 'noise', v: 0.18, lp: 0.12 }],
  hueco: [{ f: 90, f2: 50, d: 0.18, w: 'sine', v: 0.45 }, { f: 0, d: 0.12, w: 'noise', v: 0.2, lp: 0.2 }],
  tanqueo: [{ f: 180, d: 0.6, w: 'tri', v: 0.06, trem: 12 }],
  aviso: [{ f: 660, d: 0.1, w: 'square', v: 0.08, lp: 0.4 }, { f: 880, d: 0.12, w: 'square', v: 0.08, lp: 0.4, at: 0.12 }],
  record: [523, 659, 784, 1047].map((f, i) => ({ f, d: 0.16, w: 'square' as Wave, v: 0.08, lp: 0.5, at: i * 0.11 })),
  fin: [{ f: 392, f2: 196, d: 0.8, w: 'saw', v: 0.12, lp: 0.25 }],
  ladrido: [
    { f: 520, f2: 300, d: 0.11, w: 'saw', v: 0.16, lp: 0.35 },
    { f: 560, f2: 320, d: 0.12, w: 'saw', v: 0.16, lp: 0.35, at: 0.18 },
  ],
  plastico: [{ f: 900, f2: 300, d: 0.12, w: 'tri', v: 0.2 }, { f: 0, d: 0.1, w: 'noise', v: 0.12, lp: 0.6 }],
  piedra: [{ f: 0, d: 0.3, w: 'noise', v: 0.45, lp: 0.08 }, { f: 70, f2: 35, d: 0.35, w: 'sine', v: 0.55 }],
  carreta: [{ f: 0, d: 0.5, w: 'noise', v: 0.35, lp: 0.3 }, { f: 220, f2: 90, d: 0.4, w: 'square', v: 0.08, lp: 0.3 }],
  velocidad: [440, 554, 659, 880].map((f, i) => ({ f, d: 0.09, w: 'square' as Wave, v: 0.07, lp: 0.5, at: i * 0.06 })),
};

export class GameAudio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private cache = new Map<string, AudioBuffer>();
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private clips = new Map<string, AudioBuffer[]>();
  private clipManifest: Record<string, string[]> = {};
  private musicSrc: AudioBufferSourceNode | null = null;
  private musicGain: GainNode | null = null;
  private musicKey = '';
  private lastVoice = 0;
  muted = false;

  /** Debe llamarse dentro de un gesto del usuario. */
  unlock() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.connect(this.master);
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.45;
    this.musicBus.connect(this.master);
    for (const k of Object.keys(SFX)) this.cache.set(k, this.render(SFX[k]));
    void this.loadManifest();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05);
  }

  sfx(name: keyof typeof SFX | string, vol = 1) {
    if (!this.ctx) return;
    const buf = this.cache.get(name);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.sfxBus);
    src.start();
  }

  /** Motor: sube el tono con la velocidad. */
  engine(speed01: number, running: boolean) {
    if (!this.ctx) return;
    if (!this.engineOsc) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 380;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.sfxBus);
      this.engineOsc.start();
    }
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(38 + speed01 * 75, t, 0.1);
    this.engineFilter!.frequency.setTargetAtTime(260 + speed01 * 500, t, 0.1);
    this.engineGain!.gain.setTargetAtTime(running ? 0.05 + speed01 * 0.04 : 0, t, 0.15);
  }

  /** Reproduce una voz grabada (si existe). Devuelve true si sonó. */
  voice(key: string, force = false): boolean {
    if (!this.ctx) return false;
    const now = performance.now();
    if (!force && now - this.lastVoice < 1400) return false;
    const list = this.clips.get(key);
    if (!list || !list.length) {
      void this.loadClips(key);
      return false;
    }
    this.lastVoice = now;
    const src = this.ctx.createBufferSource();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    const g = this.ctx.createGain();
    g.gain.value = 0.9;
    src.connect(g).connect(this.sfxBus);
    src.start();
    return true;
  }

  async music(key: string) {
    if (!this.ctx || key === this.musicKey) return;
    this.musicKey = key;
    const file = this.clipManifest['musica-' + key]?.[0];
    if (!file) return;
    try {
      const buf = await this.fetchBuffer(file);
      if (this.musicKey !== key || !this.ctx) return;
      const t = this.ctx.currentTime;
      if (this.musicSrc && this.musicGain) {
        const old = this.musicSrc;
        this.musicGain.gain.setTargetAtTime(0, t, 0.6);
        setTimeout(() => old.stop(), 2500);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      g.gain.setTargetAtTime(1, t, 0.8);
      src.connect(g).connect(this.musicBus);
      src.start();
      this.musicSrc = src;
      this.musicGain = g;
    } catch {
      /* sin música */
    }
  }

  stopMusic() {
    if (this.musicSrc && this.ctx) {
      this.musicGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
      const s = this.musicSrc;
      setTimeout(() => s.stop(), 1200);
    }
    this.musicSrc = null;
    this.musicKey = '';
  }

  private async loadManifest() {
    try {
      const r = await fetch('./audio/manifest.json');
      if (!r.ok) return;
      this.clipManifest = await r.json();
      // Precarga las voces más frecuentes.
      for (const k of ['parada', 'ayudante', 'tanqueo', 'atraco']) void this.loadClips(k);
    } catch {
      /* sin voces */
    }
  }

  private loading = new Set<string>();
  private async loadClips(key: string) {
    if (this.loading.has(key) || this.clips.has(key)) return;
    const files = this.clipManifest[key];
    if (!files) return;
    this.loading.add(key);
    const bufs: AudioBuffer[] = [];
    for (const f of files) {
      try {
        bufs.push(await this.fetchBuffer(f));
      } catch {
        /* ignora el clip dañado */
      }
    }
    this.clips.set(key, bufs);
  }

  private async fetchBuffer(file: string) {
    const r = await fetch('./audio/' + file);
    const ab = await r.arrayBuffer();
    return await this.ctx!.decodeAudioData(ab);
  }

  private render(tones: Tone[]): AudioBuffer {
    const ctx = this.ctx!;
    const sr = ctx.sampleRate;
    const total = Math.max(...tones.map((t) => (t.at ?? 0) + t.d)) + 0.02;
    const buf = ctx.createBuffer(1, Math.ceil(total * sr), sr);
    const data = buf.getChannelData(0);
    for (const t of tones) {
      const start = Math.floor((t.at ?? 0) * sr);
      const n = Math.floor(t.d * sr);
      const a = Math.max(1, Math.floor((t.a ?? 0.008) * sr));
      let phase = 0;
      let lpState = 0;
      const lp = t.lp ?? 1;
      const vol = t.v ?? 0.2;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        const f = t.f2 != null ? t.f + (t.f2 - t.f) * k : t.f;
        phase += f / sr;
        const p = phase % 1;
        let s: number;
        switch (t.w ?? 'sine') {
          case 'square': s = p < 0.5 ? 1 : -1; break;
          case 'saw': s = 2 * p - 1; break;
          case 'tri': s = 1 - 4 * Math.abs(p - 0.5); break;
          case 'noise': s = Math.random() * 2 - 1; break;
          default: s = Math.sin(phase * Math.PI * 2);
        }
        lpState += (s - lpState) * lp;
        s = lpState;
        let env = i < a ? i / a : 1 - (i - a) / (n - a);
        env = Math.max(0, env) ** 1.4;
        if (t.trem) env *= 0.6 + 0.4 * Math.sin((i / sr) * t.trem * Math.PI * 2);
        const idx = start + i;
        if (idx < data.length) data[idx] += s * env * vol;
      }
    }
    return buf;
  }
}

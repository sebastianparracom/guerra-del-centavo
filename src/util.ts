export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const randi = (a: number, b: number) => Math.floor(rand(a, b + 1));
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p: number) => Math.random() < p;

const fmt = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
export const plata = (v: number) => (v < 0 ? '-$' : '$') + fmt.format(Math.abs(Math.round(v)));
export const metros = (m: number) => (m >= 1000 ? (m / 1000).toFixed(2).replace('.', ',') + ' km' : Math.floor(m) + ' m');

/** Mezcla dos colores hex numéricos. */
export const mixColor = (a: number, b: number, t: number) => {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(lerp(ar, br, t)) << 16) | (Math.round(lerp(ag, bg, t)) << 8) | Math.round(lerp(ab, bb, t));
};

export const store = {
  get<T>(k: string, def: T): T {
    try {
      const v = localStorage.getItem('gdc:' + k);
      return v == null ? def : (JSON.parse(v) as T);
    } catch {
      return def;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem('gdc:' + k, JSON.stringify(v));
    } catch {
      /* modo privado */
    }
  },
};

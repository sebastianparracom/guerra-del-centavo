// Arte: texturas procedurales de respaldo (dibujadas en canvas) que se reemplazan
// por los sprites WebP de /assets cuando existen en assets/manifest.json.
import * as THREE from 'three';
import { BARRIOS, type BarrioDef } from '../texts';
import { pick, rand, randi } from '../util';

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

function canvas(w: number, h: number, draw: Draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  return c;
}

function tex(c: HTMLCanvasElement | HTMLImageElement, repeat = false) {
  const t = new THREE.Texture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

const OUT = '#2b1d14';

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function noise(g: CanvasRenderingContext2D, w: number, h: number, n: number, a: number, light = false) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = light ? `rgba(255,255,255,${Math.random() * a})` : `rgba(0,0,0,${Math.random() * a})`;
    g.fillRect(Math.random() * w, Math.random() * h, rand(1, 3), rand(1, 3));
  }
}

// ---------- Calle ----------

/** Asfalto: el ancho de la textura = ancho de la calzada (10,4 m), el alto = 10 m de calle. */
function drawAsphalt(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = '#4a4a4f';
  g.fillRect(0, 0, w, h);
  noise(g, w, h, 2600, 0.25);
  noise(g, w, h, 900, 0.08, true);
  // remiendos
  for (let i = 0; i < 3; i++) {
    g.fillStyle = `rgba(30,30,34,${rand(0.2, 0.35)})`;
    g.fillRect(rand(0, w - 60), rand(0, h - 40), rand(30, 70), rand(20, 50));
  }
  const px = w / 10.4;
  // bordes sólidos
  g.fillStyle = '#e8e2c8';
  g.fillRect(0.35 * px, 0, 0.14 * px, h);
  g.fillRect(w - 0.49 * px, 0, 0.14 * px, h);
  // divisiones de carril punteadas (en x = ±1,6 m del centro)
  for (const xm of [-1.6, 1.6]) {
    const x = w / 2 + xm * px - 0.07 * px;
    g.fillRect(x, 0, 0.14 * px, h * 0.45);
  }
}

function drawSidewalk(color: string): Draw {
  return (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    noise(g, w, h, 900, 0.12);
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    g.lineWidth = 2;
    const tile = w / 3;
    for (let y = 0; y <= h; y += tile) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let x = 0; x <= w; x += tile) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    // sardinel (borde) pintado del lado de la calle
    g.fillStyle = '#d8d2c2';
    g.fillRect(0, 0, w * 0.06, h);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(w * 0.06, 0, 3, h);
  };
}

// ---------- Fachadas ----------

const NEGOCIOS = [
  'TIENDA DOÑA ROSA', 'PANADERÍA EL TRIGAL', 'DROGUERÍA LA 14', 'MISCELÁNEA', 'CERRAJERÍA', 'BILLAR EL TACO',
  'ASADERO', 'FERRETERÍA', 'PELUQUERÍA', 'MINUTOS A 200', 'FRUTERÍA', 'TALLER', 'EMPANADAS', 'PAPELERÍA',
  'CIGARRERÍA', 'SASTRERÍA', 'ARREGLOS DE CELULAR', 'RESTAURANTE CORRIENTAZO',
];

function drawFacade(b: BarrioDef): Draw {
  return (g, w, h) => {
    const base = pick(b.fachadas);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    if (b.id === 'rola') {
      // ladrillo
      g.strokeStyle = 'rgba(60,25,15,0.35)';
      g.lineWidth = 1;
      for (let y = 0; y < h; y += 8) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
        for (let x = (y / 8) % 2 ? 0 : 10; x < w; x += 20) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8); g.stroke(); }
      }
    } else {
      noise(g, w, h, 500, 0.08);
    }
    // franja / cornisa
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(0, 0, w, 8);
    g.fillRect(0, h * 0.5 - 4, w, 6);
    // ventanas del segundo piso
    const nWin = randi(2, 3);
    const ww = w / (nWin * 1.8);
    for (let i = 0; i < nWin; i++) {
      const x = (w / nWin) * (i + 0.5) - ww / 2;
      const y = h * 0.14;
      g.fillStyle = '#ffffff';
      g.fillRect(x - 4, y - 4, ww + 8, h * 0.26 + 8);
      g.fillStyle = Math.random() < 0.5 ? '#6fa8c9' : '#3d5a6c';
      g.fillRect(x, y, ww, h * 0.26);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(x + ww / 2, y); g.lineTo(x + ww / 2, y + h * 0.26); g.stroke();
      if (b.id === 'paisa' || Math.random() < 0.3) {
        // balcón con matas
        g.fillStyle = OUT;
        g.fillRect(x - 6, y + h * 0.26, ww + 12, 4);
        for (let k = 0; k < 3; k++) {
          g.fillStyle = pick(['#e63946', '#f4a261', '#ff70a6', '#2a9d8f']);
          g.beginPath(); g.arc(x + (ww / 3) * (k + 0.5), y + h * 0.26 - 4, 5, 0, 7); g.fill();
        }
      }
    }
    // primer piso: local con toldo
    const shopY = h * 0.55;
    const open = Math.random() < 0.7;
    g.fillStyle = open ? '#2a2420' : '#8d8d8d';
    g.fillRect(w * 0.08, shopY + 22, w * 0.62, h - shopY - 22);
    if (open) {
      // mercancía
      for (let i = 0; i < 14; i++) {
        g.fillStyle = pick(['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b']);
        g.fillRect(w * 0.1 + Math.random() * w * 0.56, shopY + 30 + Math.random() * (h - shopY - 40), 8, 10);
      }
    } else {
      g.strokeStyle = 'rgba(0,0,0,0.25)';
      for (let y = shopY + 26; y < h; y += 6) { g.beginPath(); g.moveTo(w * 0.08, y); g.lineTo(w * 0.7, y); g.stroke(); }
    }
    // toldo a rayas
    const c1 = pick(['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#ffb703']);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? c1 : '#fafafa';
      g.fillRect(w * 0.05 + (i * w * 0.68) / 8, shopY + 6, (w * 0.68) / 8 + 1, 16);
    }
    // aviso del negocio
    g.fillStyle = '#fff8e1';
    roundRect(g, w * 0.06, shopY - 18, w * 0.66, 22, 4);
    g.fill();
    g.fillStyle = OUT;
    g.font = `bold ${Math.floor(w / 18)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(pick(NEGOCIOS), w * 0.39, shopY - 7, w * 0.62);
    // puerta de la casa
    g.fillStyle = pick(['#6b3e26', '#2d6a4f', '#1d3557', '#9d0208']);
    g.fillRect(w * 0.76, shopY + 10, w * 0.17, h - shopY - 10);
    g.fillStyle = '#ffd166';
    g.fillRect(w * 0.9, shopY + (h - shopY) * 0.55, 4, 4);
    noise(g, w, h, 300, 0.07);
  };
}

// ---------- Busetas ----------

interface Livery {
  body: string;
  stripe: string;
  stripe2: string;
  ruta: string;
  frase: string;
  empresa: string;
}

export const LIVERIES: Livery[] = [
  { body: '#f5c518', stripe: '#1b8a3a', stripe2: '#e63946', ruta: 'RUTA 13 · CENTRO', frase: 'Dios me guíe', empresa: 'EXPRESO LA GUERRA' },
  { body: '#2e9e58', stripe: '#fafafa', stripe2: '#f5c518', ruta: 'RUTA 7 · LA PLAZA', frase: 'Mi madre me bendice', empresa: 'FLOTA EL RAYO' },
  { body: '#1f6fd1', stripe: '#fafafa', stripe2: '#e63946', ruta: 'RUTA 22 · TERMINAL', frase: 'El Patrón de la vía', empresa: 'TRANSPORTES LA PULGA' },
  { body: '#e04f2c', stripe: '#fafafa', stripe2: '#1d3557', ruta: 'RUTA 5 · HOSPITAL', frase: 'Solo Dios sabe', empresa: 'COOTRANS EL AFÁN' },
];

function drawBusRear(l: Livery, player: boolean): Draw {
  return (g, w, h) => {
    g.fillStyle = l.body;
    g.fillRect(0, 0, w, h);
    // vidrio trasero
    g.fillStyle = '#1e2b33';
    roundRect(g, w * 0.08, h * 0.08, w * 0.84, h * 0.36, 10);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.beginPath(); g.moveTo(w * 0.15, h * 0.1); g.lineTo(w * 0.3, h * 0.1); g.lineTo(w * 0.18, h * 0.42); g.lineTo(w * 0.1, h * 0.42); g.fill();
    // cabezas de pasajeros
    for (let i = 0; i < 4; i++) {
      g.fillStyle = pick(['#3b2416', '#6b4423', '#1b1b1b', '#a0522d']);
      g.beginPath(); g.arc(w * (0.22 + i * 0.19), h * 0.36, w * 0.055, Math.PI, 0); g.fill();
    }
    // ruta en el vidrio
    g.fillStyle = '#ffeb3b';
    g.font = `bold ${Math.floor(w / 13)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(l.ruta, w / 2, h * 0.16, w * 0.8);
    // franjas
    g.fillStyle = l.stripe;
    g.fillRect(0, h * 0.5, w, h * 0.07);
    g.fillStyle = l.stripe2;
    g.fillRect(0, h * 0.58, w, h * 0.035);
    // frase pintada a mano
    g.fillStyle = OUT;
    g.font = `italic bold ${Math.floor(w / 11)}px Georgia, serif`;
    g.fillText(l.frase, w / 2, h * 0.7, w * 0.86);
    // stops
    for (const x of [0.05, 0.83]) {
      g.fillStyle = '#c1121f';
      roundRect(g, w * x, h * 0.62, w * 0.12, h * 0.16, 4);
      g.fill();
      g.fillStyle = '#ffb703';
      g.fillRect(w * x, h * 0.79, w * 0.12, h * 0.05);
    }
    // placa
    g.fillStyle = '#ffd60a';
    roundRect(g, w * 0.36, h * 0.8, w * 0.28, h * 0.1, 3);
    g.fill();
    g.strokeStyle = OUT;
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = OUT;
    g.font = `bold ${Math.floor(w / 15)}px monospace`;
    g.fillText(player ? 'GDC 013' : `${pick(['SVX', 'TPK', 'WMA', 'BUS'])} ${randi(100, 999)}`, w / 2, h * 0.855);
    // parachoques
    g.fillStyle = '#c0c0c0';
    g.fillRect(0, h * 0.92, w, h * 0.08);
    g.strokeStyle = OUT;
    g.lineWidth = 6;
    g.strokeRect(0, 0, w, h);
  };
}

function drawBusSide(l: Livery): Draw {
  return (g, w, h) => {
    g.fillStyle = l.body;
    g.fillRect(0, 0, w, h);
    // ventanas
    const n = 6;
    for (let i = 0; i < n; i++) {
      const x = w * 0.05 + i * (w * 0.86) / n;
      g.fillStyle = '#1e2b33';
      roundRect(g, x, h * 0.1, (w * 0.86) / n - 8, h * 0.34, 6);
      g.fill();
      if (Math.random() < 0.8) {
        g.fillStyle = pick(['#3b2416', '#6b4423', '#1b1b1b', '#a0522d']);
        g.beginPath(); g.arc(x + (w * 0.86) / n / 2 - 4, h * 0.36, h * 0.09, Math.PI, 0); g.fill();
      }
    }
    // franjas
    g.fillStyle = l.stripe;
    g.fillRect(0, h * 0.5, w, h * 0.09);
    g.fillStyle = l.stripe2;
    g.fillRect(0, h * 0.6, w, h * 0.04);
    g.fillStyle = OUT;
    g.font = `bold ${Math.floor(h / 9)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(l.empresa, w * 0.5, h * 0.75);
    g.fillStyle = '#c0c0c0';
    g.fillRect(0, h * 0.9, w, h * 0.1);
    g.strokeStyle = OUT;
    g.lineWidth = 6;
    g.strokeRect(0, 0, w, h);
  };
}

function drawRoof(l: Livery): Draw {
  return (g, w, h) => {
    g.fillStyle = l.body;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(w * 0.1, h * 0.05, w * 0.8, h * 0.9);
    g.strokeStyle = '#d9d9d9';
    g.lineWidth = 4;
    // parrilla (portaequipaje)
    g.strokeRect(w * 0.15, h * 0.2, w * 0.7, h * 0.55);
    for (let y = h * 0.2; y < h * 0.75; y += h * 0.08) { g.beginPath(); g.moveTo(w * 0.15, y); g.lineTo(w * 0.85, y); g.stroke(); }
    // bultos
    g.fillStyle = '#8d6e63';
    g.fillRect(w * 0.25, h * 0.3, w * 0.25, h * 0.12);
    g.fillStyle = '#1976d2';
    g.fillRect(w * 0.55, h * 0.45, w * 0.2, h * 0.1);
    g.strokeStyle = OUT;
    g.lineWidth = 6;
    g.strokeRect(0, 0, w, h);
  };
}

// ---------- Personajes ----------

const PIEL = ['#8d5524', '#c68642', '#e0ac69', '#f1c27d', '#5c3317'];
const ROPA = ['#e63946', '#457b9d', '#2a9d8f', '#f4a261', '#9b5de5', '#00bbf9', '#f15bb5', '#fee440', '#6a994e'];

function person(g: CanvasRenderingContext2D, w: number, h: number, opts: { arm?: 'up' | 'walk'; shirt?: string; vest?: boolean; hat?: string; bag?: boolean }) {
  const skin = pick(PIEL);
  const shirt = opts.shirt ?? pick(ROPA);
  const pants = pick(['#264653', '#1d3557', '#3d405b', '#6d597a']);
  g.lineWidth = 5;
  g.strokeStyle = OUT;
  g.lineJoin = 'round';
  const cx = w / 2;
  // piernas
  g.fillStyle = pants;
  const legOff = opts.arm === 'walk' ? 10 : 0;
  roundRect(g, cx - 22 - legOff * 0.3, h * 0.62, 18, h * 0.32, 6); g.fill(); g.stroke();
  roundRect(g, cx + 4 + legOff * 0.3, h * 0.62, 18, h * 0.32, 6); g.fill(); g.stroke();
  // zapatos
  g.fillStyle = '#222';
  g.fillRect(cx - 26 - legOff * 0.3, h * 0.92, 24, 10);
  g.fillRect(cx + 2 + legOff * 0.3, h * 0.92, 24, 10);
  // brazo de la seña
  if (opts.arm === 'up') {
    g.fillStyle = skin;
    roundRect(g, cx + 24, h * 0.12, 16, h * 0.26, 8); g.fill(); g.stroke();
    g.beginPath(); g.arc(cx + 32, h * 0.11, 11, 0, 7); g.fill(); g.stroke();
  }
  // torso
  g.fillStyle = shirt;
  roundRect(g, cx - 30, h * 0.34, 60, h * 0.32, 14); g.fill(); g.stroke();
  if (opts.vest) {
    g.fillStyle = '#c6ff00';
    g.fillRect(cx - 26, h * 0.36, 52, h * 0.26);
    g.fillStyle = '#e0e0e0';
    g.fillRect(cx - 26, h * 0.46, 52, 7);
    g.strokeRect(cx - 26, h * 0.36, 52, h * 0.26);
  }
  if (opts.bag) {
    g.fillStyle = '#7f5539';
    roundRect(g, cx - 44, h * 0.46, 22, 26, 4); g.fill(); g.stroke();
  }
  // brazo libre
  g.fillStyle = skin;
  roundRect(g, cx - 42, h * 0.36, 14, h * 0.24, 7); g.fill(); g.stroke();
  if (opts.arm !== 'up') { roundRect(g, cx + 28, h * 0.36, 14, h * 0.24, 7); g.fill(); g.stroke(); }
  // cabeza
  g.fillStyle = skin;
  g.beginPath(); g.arc(cx, h * 0.24, 24, 0, 7); g.fill(); g.stroke();
  // pelo / gorra
  g.fillStyle = opts.hat ?? pick(['#1b1b1b', '#3b2416', '#5a3825']);
  g.beginPath(); g.arc(cx, h * 0.22, 25, Math.PI * 1.05, Math.PI * 1.95); g.fill();
  if (opts.hat) g.fillRect(cx - 4, h * 0.19, 34, 7);
  // ojos y boca
  g.fillStyle = OUT;
  g.beginPath(); g.arc(cx - 8, h * 0.245, 3, 0, 7); g.arc(cx + 8, h * 0.245, 3, 0, 7); g.fill();
  g.beginPath(); g.arc(cx, h * 0.27, 7, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
}

function drawRiders(robbers: boolean): Draw {
  return (g, w, h) => {
    g.lineWidth = 5;
    g.strokeStyle = OUT;
    g.lineJoin = 'round';
    const cx = w / 2;
    // moto (vista trasera)
    g.fillStyle = '#111';
    roundRect(g, cx - 14, h * 0.7, 28, h * 0.28, 10); g.fill(); g.stroke(); // llanta
    g.fillStyle = robbers ? '#222' : '#d62828';
    roundRect(g, cx - 34, h * 0.56, 68, h * 0.18, 12); g.fill(); g.stroke(); // carenaje
    g.fillStyle = '#ff2d2d';
    g.fillRect(cx - 10, h * 0.6, 20, 8); // stop
    g.fillStyle = '#ffd60a';
    roundRect(g, cx - 18, h * 0.66, 36, 12, 2); g.fill(); g.stroke(); // placa
    const riders = robbers ? 2 : 1;
    for (let r = 0; r < riders; r++) {
      const y = robbers ? (r === 0 ? h * 0.06 : h * 0.16) : h * 0.12;
      const s = robbers && r === 0 ? 0.88 : 1;
      const jacket = robbers ? (r === 0 ? '#1b263b' : '#3a3a3a') : pick(ROPA);
      // torso
      g.fillStyle = jacket;
      roundRect(g, cx - 34 * s, y + 44 * s, 68 * s, 70 * s, 16); g.fill(); g.stroke();
      // casco
      g.fillStyle = robbers ? '#0d0d0d' : pick(['#f1faee', '#e63946', '#1d3557']);
      g.beginPath(); g.arc(cx, y + 28 * s, 26 * s, 0, 7); g.fill(); g.stroke();
      if (!robbers) {
        // caja de domicilios
        g.fillStyle = '#ff7b00';
        roundRect(g, cx - 30, y + 46, 60, 50, 6); g.fill(); g.stroke();
        g.fillStyle = '#fff';
        g.font = 'bold 14px sans-serif';
        g.textAlign = 'center';
        g.fillText('DOMI', cx, y + 76);
      }
      // brazos
      g.fillStyle = jacket;
      roundRect(g, cx - 50 * s, y + 52 * s, 16, 50 * s, 8); g.fill(); g.stroke();
      roundRect(g, cx + 34 * s, y + 52 * s, 16, 50 * s, 8); g.fill(); g.stroke();
    }
    if (robbers) {
      // el parrillero levanta el "fierro" (caricatura)
      g.fillStyle = '#3a3a3a';
      roundRect(g, cx + 40, h * 0.02, 16, 60, 8); g.fill(); g.stroke();
      g.fillStyle = '#555';
      g.fillRect(cx + 38, h * 0.0, 34, 12);
      g.strokeRect(cx + 38, h * 0.0, 34, 12);
      g.fillRect(cx + 44, h * 0.0 + 10, 10, 14);
      // signo de peligro
      g.fillStyle = '#ff1744';
      g.font = 'bold 40px sans-serif';
      g.textAlign = 'center';
      g.fillText('!', cx - 52, h * 0.12);
    }
  };
}

function drawPimpina(g: CanvasRenderingContext2D, w: number, h: number) {
  g.lineWidth = 5;
  g.strokeStyle = OUT;
  g.fillStyle = '#ffd000';
  roundRect(g, w * 0.2, h * 0.3, w * 0.6, h * 0.62, 14); g.fill(); g.stroke();
  g.fillStyle = '#e63946';
  g.fillRect(w * 0.42, h * 0.16, w * 0.16, h * 0.15);
  g.strokeRect(w * 0.42, h * 0.16, w * 0.16, h * 0.15);
  g.fillStyle = OUT;
  g.font = `bold ${w / 6}px sans-serif`;
  g.textAlign = 'center';
  g.fillText('GAS', w / 2, h * 0.68);
}

function drawSign(text: string, bg: string, fg: string, sub = ''): Draw {
  return (g, w, h) => {
    g.fillStyle = bg;
    roundRect(g, 4, 4, w - 8, h - 8, 18);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = OUT;
    g.stroke();
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 ${Math.floor(h / (sub ? 3.6 : 2.4))}px sans-serif`;
    g.fillText(text, w / 2, sub ? h * 0.38 : h / 2, w * 0.9);
    if (sub) {
      g.font = `bold ${Math.floor(h / 5.5)}px sans-serif`;
      g.fillText(sub, w / 2, h * 0.72, w * 0.9);
    }
  };
}

function drawBlob(g: CanvasRenderingContext2D, w: number, h: number) {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(0,0,0,0.45)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
}

function drawPothole(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = '#6d6d70';
  g.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = w * 0.46 * (0.82 + Math.random() * 0.18);
    g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
  }
  g.fill();
  g.fillStyle = '#1c1c1e';
  g.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = w * 0.36 * (0.75 + Math.random() * 0.25);
    g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
  }
  g.fill();
  noise(g, w, h, 120, 0.4, true);
}

function drawPuddle(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = 'rgba(120,150,170,0.85)';
  g.beginPath();
  g.ellipse(w / 2, h / 2, w * 0.46, h * 0.36, 0, 0, 7);
  g.fill();
  g.fillStyle = 'rgba(220,240,255,0.5)';
  g.beginPath();
  g.ellipse(w * 0.4, h * 0.4, w * 0.18, h * 0.07, -0.3, 0, 7);
  g.fill();
}

// ---------- Registro de texturas ----------

export class Art {
  asphalt = tex(canvas(256, 256, drawAsphalt), true);
  sidewalk = new Map<string, THREE.Texture>();
  facades = new Map<string, THREE.Texture[]>();
  busRear: THREE.Texture[] = [];
  busSide: THREE.Texture[] = [];
  busRoof: THREE.Texture[] = [];
  pasajeros: THREE.Texture[] = [];
  peatones: THREE.Texture[] = [];
  agente: THREE.Texture;
  moto: THREE.Texture;
  ladrones: THREE.Texture;
  pimpina = tex(canvas(96, 128, drawPimpina));
  blob = tex(canvas(64, 64, drawBlob));
  hueco = tex(canvas(128, 128, drawPothole));
  charco = tex(canvas(128, 128, drawPuddle));
  signEstacion = tex(canvas(256, 128, drawSign('GASOLINA', '#e63946', '#fff', 'ESTACIÓN LA BOMBA')));
  signTaller = tex(canvas(256, 128, drawSign('TALLER', '#1d3557', '#ffd166', 'LATONERÍA Y PINTURA')));
  signReten = tex(canvas(256, 128, drawSign('RETÉN', '#c6ff00', '#1b1b1b', 'TRÁNSITO')));
  alerta = tex(canvas(64, 64, (g, w, h) => {
    g.fillStyle = '#ff1744';
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 3, 0, 7); g.fill();
    g.lineWidth = 5; g.strokeStyle = OUT; g.stroke();
    g.fillStyle = '#fff';
    g.font = `900 ${h * 0.7}px sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('!', w / 2, h * 0.54);
  }));

  constructor() {
    for (const b of BARRIOS) {
      this.sidewalk.set(b.id, tex(canvas(128, 128, drawSidewalk(b.anden)), true));
      const list: THREE.Texture[] = [];
      for (let i = 0; i < 5; i++) list.push(tex(canvas(256, 256, drawFacade(b))));
      this.facades.set(b.id, list);
    }
    LIVERIES.forEach((l, i) => {
      this.busRear.push(tex(canvas(256, 256, drawBusRear(l, i === 0))));
      this.busSide.push(tex(canvas(512, 160, drawBusSide(l))));
      this.busRoof.push(tex(canvas(128, 256, drawRoof(l))));
    });
    for (let i = 0; i < 6; i++) this.pasajeros.push(tex(canvas(128, 256, (g, w, h) => person(g, w, h, { arm: 'up', bag: Math.random() < 0.4 }))));
    for (let i = 0; i < 4; i++) this.peatones.push(tex(canvas(128, 256, (g, w, h) => person(g, w, h, { arm: 'walk', hat: Math.random() < 0.3 ? '#e9c46a' : undefined }))));
    this.agente = tex(canvas(128, 256, (g, w, h) => person(g, w, h, { shirt: '#2d6a4f', vest: true, hat: '#1b4332' })));
    this.moto = tex(canvas(160, 200, drawRiders(false)));
    this.ladrones = tex(canvas(200, 240, drawRiders(true)));
  }

  /** Reemplaza texturas por los assets generados (si existen). */
  async loadAssets(onDone: () => void) {
    let manifest: Record<string, string[]>;
    try {
      const r = await fetch('./assets/manifest.json');
      if (!r.ok) return;
      manifest = await r.json();
    } catch {
      return;
    }
    const load = (file: string) =>
      new Promise<HTMLImageElement>((res, rej) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => res(img);
        img.onerror = rej;
        img.src = './assets/' + file;
      });
    const swap = async (key: string, targets: THREE.Texture[], replace = true) => {
      const files = manifest[key];
      if (!files?.length) return;
      const imgs = (await Promise.allSettled(files.map(load)))
        .filter((r): r is PromiseFulfilledResult<HTMLImageElement> => r.status === 'fulfilled')
        .map((r) => r.value);
      if (!imgs.length) return;
      if (replace) {
        targets.forEach((t, i) => {
          t.image = imgs[i % imgs.length];
          t.needsUpdate = true;
        });
        for (let i = targets.length; i < imgs.length; i++) targets.push(tex(imgs[i]));
      }
    };
    const jobs: Promise<void>[] = [];
    for (const b of BARRIOS) jobs.push(swap('fachada-' + b.id, this.facades.get(b.id)!));
    jobs.push(swap('pasajero', this.pasajeros));
    jobs.push(swap('peaton', this.peatones));
    jobs.push(swap('agente', [this.agente]));
    jobs.push(swap('moto', [this.moto]));
    jobs.push(swap('ladrones', [this.ladrones]));
    jobs.push(swap('pimpina', [this.pimpina]));
    await Promise.allSettled(jobs);
    onDone();
  }
}

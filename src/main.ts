import '@fontsource/lilita-one/latin-400.css';
import './style.css';
import * as THREE from 'three';
import { GameAudio } from './audio';
import { Art } from './game/art';
import { Game, type Summary } from './game/game';
import { Input } from './input';
import { T } from './texts';
import { Hud } from './ui/hud';
import { metros, plata, store } from './util';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

// ---------- Plataforma ----------
const isTouch = matchMedia('(hover: none), (pointer: coarse)').matches;
document.body.classList.toggle('touch', isTouch);

// ---------- Render ----------
const canvas = $<HTMLCanvasElement>('c');
const dpr = Math.min(window.devicePixelRatio || 1, 2);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr < 2, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
let pixelRatio = dpr;
renderer.setPixelRatio(pixelRatio);
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 260);

const art = new Art();
const input = new Input($('stage'));
const audio = new GameAudio();
const hud = new Hud();

let state: 'menu' | 'run' | 'pause' | 'over' = 'menu';
let muted = store.get('muted', false);
audio.muted = muted;

const game = new Game(art, input, {
  money: (d) => hud.money$(d),
  toast: (t, k) => state === 'run' && hud.toast(t, k),
  bubble: (t, who) => state === 'run' && hud.bubble(t, who),
  sfx: (n, v) => audio.sfx(n, v),
  voice: (k, f) => audio.voice(k, f),
  barrio: (id, name) => {
    if (state !== 'run') return;
    hud.toast(`${T.bienvenido} ${name}`, 'info');
    void audio.music(id);
  },
  over: (sum) => showOver(sum),
}, camera);
game.audioEngine = (s, on) => audio.engine(s, on);
if (import.meta.env.DEV) Object.assign(window, { __game: game, __input: input });

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  game.updateCamera(0, camera.aspect);
}
window.addEventListener('resize', resize);
resize();

// ---------- Controles táctiles y botones ----------
input.bindHold($('t-gas'), 'gas');
input.bindHold($('t-brake'), 'brake');
input.bindTap($('t-horn'), () => input.horn());
input.onFirstGesture = () => audio.unlock();
input.onPause = () => (state === 'run' ? pause() : state === 'pause' ? resume() : undefined);
input.onMute = toggleMute;

function setSoundLabels() {
  for (const id of ['btn-sound', 'btn-sound2']) $(id).textContent = muted ? '🔇 Sin sonido' : '🔊 Sonido';
}
function toggleMute() {
  muted = !muted;
  store.set('muted', muted);
  audio.setMuted(muted);
  setSoundLabels();
}
setSoundLabels();

const click = (id: string, fn: () => void) => $(id).addEventListener('click', () => { audio.unlock(); fn(); });
click('btn-play', startRun);
click('btn-again', startRun);
click('btn-resume', resume);
click('btn-quit', toMenu);
click('btn-home', toMenu);
click('btn-sound', toggleMute);
click('btn-sound2', toggleMute);
$('btn-pause').addEventListener('pointerdown', (e) => { e.stopPropagation(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') pause(); });

function show(id: string, on: boolean) { $(id).hidden = !on; }

function refreshRecord() {
  const r = store.get<{ plata: number; dist: number } | null>('record', null);
  $('menu-record').textContent = r ? `${T.record}: ${plata(r.plata)} · ${metros(r.dist)}` : '';
}
refreshRecord();

// ---------- Tutorial integrado (primeras 3 partidas) ----------
let runs = store.get('runs', 0);
const tips = [
  { at: 15, text: T.tutorial[0] },
  { at: 240, text: T.tutorial[1] },
  { at: 430, text: T.tutorial[2] },
];
let tipIdx = 0;

function startRun() {
  hud.clear();
  input.reset();
  show('menu', false); show('fin', false); show('pausa', false);
  show('hud', true); show('touch', isTouch);
  state = 'run';
  runs++;
  store.set('runs', runs);
  tipIdx = runs <= 3 ? 0 : tips.length;
  game.start();
}

function pause() {
  if (state !== 'run') return;
  state = 'pause';
  input.reset();
  show('pausa', true);
  audio.engine(0, false);
}
function resume() {
  if (state !== 'pause') return;
  show('pausa', false);
  state = 'run';
  last = performance.now();
}
function toMenu() {
  state = 'menu';
  show('pausa', false); show('fin', false); show('hud', false); show('touch', false);
  show('menu', true);
  audio.engine(0, false);
  audio.stopMusic();
  game.reset();
  refreshRecord();
}

function showOver(sum: Summary) {
  state = 'over';
  show('touch', false);
  const prev = store.get<{ plata: number; dist: number } | null>('record', null);
  const isRecord = !prev || sum.producido > prev.plata;
  if (isRecord) store.set('record', { plata: sum.producido, dist: Math.max(sum.distancia, prev?.dist ?? 0) });
  else if (sum.distancia > prev.dist) store.set('record', { ...prev, dist: sum.distancia });
  setTimeout(() => {
    if (state !== 'over') return;
    show('hud', false);
    $('t-razon').textContent = sum.razon;
    const tot = $('t-producido');
    tot.textContent = plata(sum.producido);
    tot.classList.toggle('neg', sum.producido < 0);
    $('t-num').textContent = 'No. ' + String(Math.floor(Math.random() * 1e6)).padStart(6, '0');
    show('t-record', isRecord && sum.producido > 0);
    const rows: [string, string, boolean?][] = [
      [T.distancia, metros(sum.distancia)],
      [T.pasajeros, String(sum.pasajeros)],
      ['Pasajes y bonos', plata(sum.ganado)],
      ['Descuentos por timbre', plata(-sum.descuentos), true],
      ['Multas y gastos', plata(-sum.multas), true],
      ['Gasolina', plata(-sum.gasolina), true],
      [T.robado, plata(-sum.robado), true],
    ];
    $('t-rows').innerHTML = rows
      .map(([k, v, neg]) => `<dt>${k}</dt><dd class="${neg && v !== '$0' ? 'neg' : ''}">${v}</dd>`)
      .join('');
    show('fin', true);
    if (isRecord && sum.producido > 0) audio.sfx('record');
    audio.stopMusic();
  }, 1400);
}

// ---------- Bucle ----------
const STEP = 1 / 60;
let acc = 0;
let last = performance.now();
let slowFrames = 0;
let fastFrames = 0;

function frame(now: number) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;

  if (state === 'run' || state === 'over' || state === 'menu') {
    acc += dt;
    while (acc >= STEP) {
      game.update(state === 'run' ? STEP : STEP * (state === 'menu' ? 1 : 0));
      acc -= STEP;
    }
  }
  if (state === 'run') {
    while (tipIdx < tips.length && game.s > tips[tipIdx].at) hud.toast(tips[tipIdx++].text, 'info');
  }
  game.updateCamera(dt, camera.aspect);
  renderer.render(game.scene, camera);
  if (state === 'run' || state === 'over') hud.update(game);

  // Resolución dinámica: baja si el teléfono no da los 50 fps
  if (dt > 1 / 45) slowFrames++;
  else fastFrames++;
  if (slowFrames > 90 && pixelRatio > 0.75) {
    pixelRatio = Math.max(0.75, pixelRatio - 0.25);
    renderer.setPixelRatio(pixelRatio);
    resize();
    slowFrames = fastFrames = 0;
  } else if (fastFrames > 600) {
    if (pixelRatio < dpr && slowFrames < 10) {
      pixelRatio = Math.min(dpr, pixelRatio + 0.25);
      renderer.setPixelRatio(pixelRatio);
      resize();
    }
    slowFrames = fastFrames = 0;
  }
}
requestAnimationFrame(frame);

// Assets generados (si existen) y fin de la carga
void art.loadAssets(() => {});
fetch('./assets/logo.webp', { method: 'HEAD' })
  .then((r) => {
    if (!r.ok) return;
    const img = $<HTMLImageElement>('logo');
    img.src = './assets/logo.webp';
    img.hidden = false;
    document.querySelector('.title')?.setAttribute('hidden', '');
  })
  .catch(() => {});
requestAnimationFrame(() => setTimeout(() => $('boot').classList.add('gone'), 250));

// PWA: service worker solo en producción
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

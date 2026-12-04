// HUD en HTML sobre el canvas: se actualiza desde el estado del juego cada cuadro.
import * as THREE from 'three';
import { C } from '../config';
import type { Game } from '../game/game';
import { metros, plata } from '../util';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export class Hud {
  private money = $('h-money');
  private mult = $('h-mult');
  private dist = $('h-dist');
  private kmh = $('h-kmh');
  private latas = $('h-latas');
  private gas = $('h-gas');
  private gasBox = $('h-gasbox');
  private pax = $('h-pax');
  private parada = $('parada');
  private paradaN = $('parada-n');
  private paradaBar = $('parada-bar');
  private paradaMsg = $('parada-msg');
  private toasts = $('toasts');
  private floats = $('floats');
  private bubbles = $('bubbles');
  private fuel = $('fueling');
  private v = new THREE.Vector3();
  private last = { money: NaN, mult: -1, latas: -1, pax: -1, pending: -1 };

  update(g: Game) {
    const m = Math.round(g.money);
    if (m !== this.last.money) {
      this.last.money = m;
      this.money.textContent = plata(m);
      this.money.classList.toggle('neg', m < 0);
    }
    if (g.mult !== this.last.mult) {
      this.last.mult = g.mult;
      this.mult.textContent = 'x' + g.mult;
      this.mult.classList.toggle('hot', g.mult > 1);
      this.mult.classList.remove('pop');
      void this.mult.offsetWidth;
      this.mult.classList.add('pop');
    }
    this.dist.textContent = metros(g.s);
    this.kmh.textContent = Math.round(g.kmh) + ' km/h';
    if (g.latas !== this.last.latas) {
      this.last.latas = g.latas;
      this.latas.innerHTML = Array.from({ length: C.LATAS }, (_, i) => `<i class="${i < g.latas ? '' : 'off'}"></i>`).join('');
    }
    const gp = g.gas / C.TANQUE;
    this.gas.style.transform = `scaleX(${gp})`;
    this.gasBox.classList.toggle('low', gp < 0.25);
    if (g.pax.length !== this.last.pax) {
      this.last.pax = g.pax.length;
      this.pax.innerHTML = `<b>${g.pax.length}</b>/${C.CUPO}`;
      this.pax.classList.toggle('over', g.overCap);
    }
    // Indicador de parada
    const show = g.pending > 0;
    this.parada.hidden = !show;
    if (show) {
      if (g.pending !== this.last.pending) this.paradaN.textContent = String(g.pending);
      const k = Math.min(1, g.paradaT / C.PARADA_GRACIA_S);
      this.paradaBar.style.transform = `scaleX(${1 - k})`;
      const late = g.paradaT > C.PARADA_GRACIA_S;
      this.parada.classList.toggle('late', late);
      this.paradaMsg.textContent = late ? '¡Le están descontando!' : g.rightLane ? 'Frene ya' : 'Oríllese y pare';
    }
    this.last.pending = g.pending;
    this.fuel.hidden = !g.fueling;

    // Las burbujas siguen al bus
    const p = g.busScreen(this.v);
    // anclado al bus, pero sin dejar que la burbuja se salga de la pantalla
    const W = window.innerWidth, half = Math.min(170, W * 0.45);
    const x = Math.min(Math.max((p.x * 0.5 + 0.5) * W, half), W - half);
    const y = (-p.y * 0.5 + 0.5) * window.innerHeight;
    this.bubbles.style.transform = `translate(${x}px, ${y}px)`;
  }

  money$(delta: number) {
    if (Math.abs(delta) < 1) return;
    const el = document.createElement('div');
    el.className = 'float ' + (delta > 0 ? 'up' : 'down');
    el.textContent = (delta > 0 ? '+' : '') + plata(delta);
    this.floats.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  toast(text: string, kind: string = 'info') {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.textContent = text;
    if (kind === 'big') {
      document.getElementById('stamp')?.remove();
      el.id = 'stamp';
      document.getElementById('app')!.appendChild(el);
      setTimeout(() => el.remove(), 2200);
      return;
    }
    while (this.toasts.children.length >= 3) this.toasts.firstChild!.remove();
    this.toasts.appendChild(el);
    setTimeout(() => el.classList.add('out'), 1900);
    setTimeout(() => el.remove(), 2300);
  }

  bubble(text: string, who: string) {
    while (this.bubbles.children.length >= 3) this.bubbles.firstChild!.remove();
    const el = document.createElement('div');
    el.className = 'bubble ' + who;
    el.style.setProperty('--dx', `${(Math.random() - 0.5) * Math.min(120, Math.max(0, window.innerWidth - 360) * 0.3)}px`);
    el.textContent = text;
    this.bubbles.appendChild(el);
    this.stackBubbles();
    setTimeout(() => { el.remove(); this.stackBubbles(); }, 2400);
  }

  /** La más nueva abajo (junto al bus); las anteriores suben para no taparse. */
  private stackBubbles() {
    let y = 0;
    const kids = [...this.bubbles.children] as HTMLElement[];
    for (let i = kids.length - 1; i >= 0; i--) {
      kids[i].style.bottom = `${y}px`;
      y += kids[i].offsetHeight + 14;
    }
  }

  clear() {
    this.toasts.innerHTML = '';
    this.floats.innerHTML = '';
    this.bubbles.innerHTML = '';
    document.getElementById('stamp')?.remove();
    this.last = { money: NaN, mult: -1, latas: -1, pax: -1, pending: -1 };
  }
}

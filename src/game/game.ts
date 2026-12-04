// Núcleo de Guerra del Centavo: reglas, entidades, IA, colisiones y aparición de obstáculos.
import * as THREE from 'three';
import { C, KMH, laneX } from '../config';
import type { Input } from '../input';
import {
  APROVECHAN, GRITOS_ATRACO, GRITOS_AYUDANTE, GRITOS_SOBRECUPO, INSULTOS_PARADA, INSULTOS_TANQUEO, QUEJAS_CARRETA, QUEJAS_CHARCO,
  QUEJAS_HUECO, QUEJAS_PERRO, QUEJAS_PIEDRA, QUEJAS_SILLA, T,
} from '../texts';
import { chance, clamp, lerp, pick, plata, rand, randi } from '../util';
import type { Art } from './art';
import {
  carretaMesh, decal, estacionMesh, makeBus, perroMesh, personSprite, piedraMesh, pimpinaMesh, retenMesh, riderMesh, shadow, sillaMesh,
  tallerMesh, zoneBox, type BusMesh,
} from './meshes';
import { Particles } from './particles';
import { World } from './world';

type Kind =
  | 'rival' | 'moto' | 'ladrones' | 'peaton' | 'hueco' | 'charco' | 'reten' | 'estacion' | 'taller' | 'pimpina' | 'grupo' | 'walker'
  | 'piedra' | 'perro' | 'carreta' | 'silla';

/** Lo que ocupa un carril: nunca se ponen en los 3 carriles a la vez. */
/** Lo que se mueve por su cuenta: solo choca si el bus lo golpea de frente. */
const MOVILES = new Set<Kind>(['rival', 'moto', 'ladrones', 'peaton', 'perro']);
const BLOQUEA = new Set<Kind>(['hueco', 'charco', 'rival', 'moto', 'pimpina', 'piedra', 'perro', 'carreta', 'silla']);

class Ent {
  dead = false;
  t = 0;
  state = 0;
  lane = 1;
  x = 0;
  v = 0;
  len = 1;
  w = 1;
  hit = false;
  cruise = 0;
  // cambio de carril
  toLane = -1;
  fromX = 0;
  laneT = 1;
  laneDur = 0.6;
  blinkT = 0;
  // varios
  count = 0;
  wet = 0;
  side = 1;
  used = false;
  warned = false;
  passed = false;
  claimedBy: Ent | null = null;
  target: Ent | null = null;
  sprites: THREE.Sprite[] = [];
  bus: BusMesh | null = null;
  // caminante (efecto visual)
  x2 = 0;
  s2 = 0;
  x1 = 0;
  s1 = 0;
  dur = 0;
  life = 0;
  // volando por el aire tras un golpe
  vy = 0;
  spin = 0;
  constructor(public kind: Kind, public s: number, public obj: THREE.Object3D) {}
}

export interface Summary {
  producido: number;
  distancia: number;
  pasajeros: number;
  ganado: number;
  descuentos: number;
  multas: number;
  gasolina: number;
  robado: number;
  razon: string;
  record: boolean;
}

export interface GameEvents {
  money(delta: number): void;
  toast(text: string, kind?: 'info' | 'warn' | 'bad' | 'good' | 'big'): void;
  bubble(text: string, who: 'pax' | 'ayudante' | 'ladron'): void;
  sfx(name: string, vol?: number): void;
  voice(key: string, force?: boolean): boolean;
  barrio(id: string, name: string): void;
  over(sum: Summary): void;
}

interface Pax {
  t: number;
  rang: boolean;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

export class Game {
  readonly scene = new THREE.Scene();
  readonly world: World;
  private fx: Particles;
  private ents: Ent[] = [];
  private busMesh: BusMesh;

  // Estado de la partida
  running = false;
  s = 0;
  x = laneX(1);
  lane = 1;
  targetLane = 1;
  v = 0;
  latas: number = C.LATAS;
  gas: number = C.TANQUE;
  money = 0;
  racha = 0;
  pax: Pax[] = [];
  pending = 0;
  paradaT = 0;
  fueling = false;
  freeze = 0; // atraco: el bus queda quieto
  private invuln = 0;
  private outOfGasT = 0;
  private boardT = 0;
  private alightT = 0;
  private insultT = 0;
  private drainAcc = 0;
  private drainTick = 0;
  private hornCd = 0;
  private hintCd = 0;
  private tilt = 0;
  private shakeA = 0;
  private time = 0;
  private stats = { pasajeros: 0, ganado: 0, descuentos: 0, multas: 0, gasolina: 0, robado: 0 };
  private next: Record<string, number> = {};
  private lowGasWarned = false;
  private fullWarned = false;
  private nivel = 0;
  private bajaron = 0; // pasajeros que se bajaron en la parada actual
  private aprovechoHecho = false;
  private perroHint = false;

  constructor(private art: Art, private input: Input, private ev: GameEvents, readonly camera: THREE.PerspectiveCamera) {
    this.world = new World(this.scene, art);
    this.world.onBarrio = (b) => this.ev.barrio(b.id, b.nombre);
    this.fx = new Particles(this.scene);
    this.busMesh = makeBus(art, 0);
    this.scene.add(this.busMesh.root);
    this.reset();
  }

  get mult() {
    return clamp(1 + this.racha, 1, C.RACHA_MAX);
  }
  get kmh() {
    return this.v / KMH;
  }
  /** Velocidad crucero (km/h): sube sin parar con la distancia hasta el techo. */
  get crucero() {
    return Math.min(C.CRUCERO_MAX, C.CRUCERO_INI + (this.s / C.NIVEL_CADA_M) * C.CRUCERO_PASO_KMH);
  }
  get overCap() {
    return this.pax.length > C.CUPO;
  }
  get rightLane() {
    return Math.abs(this.x - laneX(C.RIGHT_LANE)) < 0.8;
  }
  get stopped() {
    return this.kmh < C.STOP_MAX_KMH;
  }

  reset() {
    for (const e of this.ents) this.scene.remove(e.obj);
    this.ents = [];
    this.fx.clear();
    this.world.reset();
    Object.assign(this, {
      s: 0, x: laneX(1), lane: 1, targetLane: 1, v: 0, latas: C.LATAS, gas: C.TANQUE, money: 0, racha: 0, pax: [], pending: 0,
      paradaT: 0, fueling: false, freeze: 0, invuln: 0, outOfGasT: 0, boardT: 0, alightT: 0, insultT: 0, drainAcc: 0,
      drainTick: 0, hornCd: 0, hintCd: 0, tilt: 0, shakeA: 0, time: 0, lowGasWarned: false, fullWarned: false, nivel: 0, bajaron: 0,
      aprovechoHecho: false, perroHint: false,
    });
    this.stats = { pasajeros: 0, ganado: 0, descuentos: 0, multas: 0, gasolina: 0, robado: 0 };
    this.next = {
      grupo: 18, hueco: 90, charco: 140, rival: 420, moto: 480, peaton: 1200, reten: 1250, pimpina: 900,
      ladrones: C.ATRACO_DESDE_M, estacion: C.ESTACION_PRIMERA, taller: 1100, piedra: 280, silla: 200, perro: 380, carreta: 650,
    };
    this.busMesh.bodyMats.forEach((m) => m.color.setHex(0xffffff));
    this.world.update(0);
    this.spawnAhead();
    this.placeBus();
    this.updateCamera(0, 1);
  }

  start() {
    this.reset();
    this.running = true;
    this.v = 6;
  }

  // ------------------------------------------------------------------ bucle

  update(dt: number) {
    this.time += dt;
    this.fx.update(dt);
    if (!this.running) {
      this.placeBus();
      return;
    }
    const d = clamp(this.s / C.DIFICULTAD_M, 0, 1);

    // --- Entrada
    const dl = this.input.takeLane();
    if (dl && this.freeze <= 0) this.targetLane = clamp(this.targetLane + dl, 0, C.LANES - 1);
    if (this.input.takeHorn()) this.horn();
    this.hornCd -= dt;
    this.hintCd -= dt;

    // --- Movimiento lateral
    const tx = laneX(this.targetLane);
    const step = (C.LANE_W / C.LANE_CHANGE_S) * dt;
    const dx = tx - this.x;
    this.x += Math.abs(dx) < step ? dx : Math.sign(dx) * step;
    this.lane = Math.round(this.x / C.LANE_W) + 1;
    this.tilt = lerp(this.tilt, -dx * 0.06, 1 - Math.exp(-dt * 10));

    // --- Velocidad
    const crucero = this.crucero;
    const nivel = Math.floor(this.s / C.NIVEL_CADA_M);
    if (nivel > this.nivel) {
      this.nivel = nivel;
      if (crucero < C.CRUCERO_MAX) {
        this.ev.toast(`¡Nivel ${nivel + 1}! Más velocidad: ${Math.round(crucero)} km/h`, 'info');
        this.ev.sfx('velocidad');
      }
    }
    let target = (crucero + (this.input.gas ? C.GAS_EXTRA : 0)) * KMH;
    if (this.overCap) target *= 0.9;
    if (this.gas <= 0) target = 0;
    const prevKmh = this.kmh;
    if (this.freeze > 0) {
      this.freeze -= dt;
      this.v = Math.max(0, this.v - 30 * dt);
    } else if (this.input.brake) {
      this.v = Math.max(0, this.v - C.BRAKE * dt);
      if (prevKmh > 30 && this.time % 0.5 < dt) this.ev.sfx('frenazo', 0.6);
    } else if (this.v < target) {
      this.v = Math.min(target, this.v + C.ACCEL * dt * (this.gas <= 0 ? 0 : 1));
    } else {
      this.v = Math.max(target, this.v - (this.gas <= 0 ? 6 : C.COAST_DECEL) * dt);
    }
    this.s += this.v * dt;

    // --- Gasolina
    const consumo = this.v < 0.5 ? C.CONSUMO_RALENTI : C.CONSUMO_BASE * (0.45 + 0.55 * (this.v / (C.CRUCERO_INI * KMH)));
    this.gas = Math.max(0, this.gas - consumo * (this.overCap ? C.CONSUMO_SOBRECUPO : 1) * dt * (this.fueling ? 0 : 1));
    if (this.gas < 25 && !this.lowGasWarned) {
      this.lowGasWarned = true;
      this.ev.toast('¡Se está acabando la gasolina!', 'warn');
      this.ev.sfx('aviso');
    }
    if (this.gas > 40) this.lowGasWarned = false;
    if (this.gas <= 0) {
      this.outOfGasT += dt;
      if (this.outOfGasT > C.SIN_GASOLINA_S && this.v < 0.3) return this.gameOver(T.finGasolina);
    } else this.outOfGasT = 0;

    this.invuln = Math.max(0, this.invuln - dt);

    // --- Pasajeros: timbre, parada, subida
    this.updatePasajeros(dt);
    // --- Estación y taller
    this.updateEstructuras(dt);
    // --- Entidades
    for (const e of this.ents) this.updateEnt(e, dt, d);
    this.collisions();
    // --- Limpieza y aparición
    this.ents = this.ents.filter((e) => {
      const gone = e.dead || e.s < this.s - C.VIEW_BEHIND - 20 || e.s > this.s + C.VIEW_AHEAD + 60;
      if (gone) this.scene.remove(e.obj);
      return !gone;
    });
    this.spawnAhead();

    // --- Daño visible: humo
    if (this.latas < C.LATAS && chance(dt * (C.LATAS - this.latas) * 6)) {
      this.fx.emit(this.x + rand(-0.6, 0.6), 2.8, -this.s + 4.6, this.latas === 1 ? 0x333333 : 0x888888, 1, { up: 1.5, size: 0.8, life: 1.2, back: 3 });
    }
    this.audioEngine?.(this.kmh / 100, this.gas > 0);
    this.world.update(this.s);
    this.placeBus();
  }

  audioEngine: ((speed01: number, on: boolean) => void) | null = null;

  // ------------------------------------------------------------------ pasajeros

  private updatePasajeros(dt: number) {
    // Timbres
    for (const p of this.pax) {
      if (p.rang) continue;
      p.t -= dt;
      if (p.t <= 0) {
        p.rang = true;
        if (this.pending === 0) this.paradaT = 0;
        this.pending++;
        this.ev.sfx('timbre');
      }
    }

    const canStop = this.stopped && this.rightLane && this.freeze <= 0;

    // Bajada: hay que orillarse y parar
    if (this.pending > 0) {
      this.paradaT += dt;
      if (canStop) {
        if (!this.aprovechoHecho) {
          // los que iban a timbrar pronto aprovechan la parada: menos frenadas
          this.aprovechoHecho = true;
          let n = 0;
          for (const p of this.pax) {
            if (!p.rang && p.t < C.TIMBRE_APROVECHA_S) {
              p.rang = true;
              this.pending++;
              n++;
            }
          }
          if (n) this.ev.bubble(pick(APROVECHAN), 'pax');
        }
        this.alightT += dt;
        if (this.alightT >= C.ALIGHT_EVERY) {
          this.alightT = 0;
          const i = this.pax.findIndex((p) => p.rang);
          if (i >= 0) this.pax.splice(i, 1);
          this.pending--;
          this.bajaron++;
          this.spawnWalker(false);
          if (this.pending === 0) {
            if (this.paradaT - this.bajaron * C.ALIGHT_EVERY <= C.PARADA_GRACIA_S + C.ALIGHT_EVERY * 2) {
              const before = this.mult;
              this.racha = Math.min(this.racha + 1, C.RACHA_MAX - 1);
              this.ev.toast(this.mult > before ? `¡Bien parado! Racha x${this.mult}` : '¡Bien parado!', 'good');
            }
            this.paradaT = 0;
            this.insultT = 0;
            this.bajaron = 0;
            this.aprovechoHecho = false;
          }
        }
      } else if (this.stopped && !this.rightLane && this.hintCd <= 0) {
        this.hintCd = 2;
        this.ev.toast(T.orillese, 'warn');
      }
      // Castigo: insultos y descuento creciente
      const over = this.paradaT - C.PARADA_GRACIA_S;
      if (over > 0 && this.pending > 0 && !canStop) {
        const rate = C.DESCUENTO_BASE + C.DESCUENTO_CRECE * over + C.DESCUENTO_POR_PAX * (this.pending - 1);
        const loss = rate * dt;
        this.money -= loss;
        this.stats.descuentos += loss;
        this.drainAcc += loss;
        this.drainTick += dt;
        if (this.drainTick >= 1) {
          this.ev.money(-this.drainAcc);
          this.ev.sfx('descuento');
          this.drainAcc = 0;
          this.drainTick = 0;
        }
        this.insultT -= dt;
        if (this.insultT <= 0) {
          this.insultT = C.INSULTO_CADA_S;
          this.ev.bubble(pick(INSULTOS_PARADA), 'pax');
          this.ev.voice('parada');
        }
      }
    } else {
      this.alightT = 0;
      if (this.drainAcc > 0) {
        this.ev.money(-this.drainAcc);
        this.drainAcc = 0;
      }
    }

    // Subida: carril derecho, despacio, junto al grupo que hace la seña
    const slow = this.kmh < C.PICKUP_MAX_KMH && this.rightLane && this.freeze <= 0;
    if (!slow) {
      this.boardT = C.BOARD_EVERY * 0.5;
      return;
    }
    const door = this.s + 2.5;
    const g = this.ents.find((e) => e.kind === 'grupo' && !e.dead && e.count > 0 && e.wet <= 0 && Math.abs(e.s - door) < C.PICKUP_RANGE);
    if (!g) return;
    if (this.pax.length >= C.CUPO + C.SOBRECUPO) {
      if (!this.fullWarned) {
        this.fullWarned = true;
        this.ev.toast(T.yaNoCabe, 'warn');
      }
      return;
    }
    this.boardT += dt;
    if (this.boardT < C.BOARD_EVERY) return;
    this.boardT = 0;
    this.fullWarned = false;
    g.count--;
    g.used = true;
    const sp = g.sprites.pop();
    if (sp) this.boardWalker(sp, g);
    if (g.count <= 0) g.dead = true;
    if (g.claimedBy) {
      this.ev.toast(T.robo, 'good');
      this.addMoney(C.ROBO_PASAJERO_BONUS);
      g.claimedBy.target = null;
      g.claimedBy = null;
    }
    const pago = C.PASAJE * this.mult;
    this.addMoney(pago);
    this.stats.pasajeros++;
    this.ev.sfx('moneda');
    this.pax.push({ t: rand(C.TIMBRE_MIN_S, C.TIMBRE_MAX_S), rang: false });
    if (this.pax.length === C.CUPO + 1) {
      this.ev.bubble(pick(GRITOS_SOBRECUPO), 'ayudante');
      this.ev.voice('sobrecupo', true);
    } else if (chance(0.25)) {
      this.ev.bubble(pick(GRITOS_AYUDANTE), 'ayudante');
      this.ev.voice('ayudante');
    }
  }

  private addMoney(v: number) {
    this.money += v;
    this.stats.ganado += v;
    this.ev.money(v);
  }

  private charge(v: number, kind: 'multas' | 'gasolina' | 'descuentos', silent = false) {
    this.money -= v;
    this.stats[kind] += v;
    if (!silent) this.ev.money(-v);
  }

  // ------------------------------------------------------------------ estación / taller

  private fuelAcc = 0;
  private updateEstructuras(dt: number) {
    const canStop = this.stopped && this.rightLane;
    let fueling = false;
    for (const e of this.ents) {
      if (e.kind === 'estacion') {
        const inZone = Math.abs(this.s - e.s) < C.ESTACION_LARGO / 2 + 2;
        if (!e.warned && e.s - this.s < 160) {
          e.warned = true;
          this.ev.toast(T.estacion, 'info');
        }
        if (inZone && canStop) {
          fueling = true;
          if (!e.used) {
            e.used = true;
            if (this.pax.length > 0) this.paxBajanBravos();
          }
          const space = C.TANQUE - this.gas;
          if (space > 0.05) {
            const afford = Math.max(0, this.money) / C.PRECIO_GASOLINA;
            const amt = Math.min(C.TANQUEO_RATE * dt, space, afford);
            if (amt <= 0.0001) {
              if (this.hintCd <= 0) {
                this.hintCd = 3;
                this.ev.toast(T.sinPlataGasolina, 'bad');
              }
            } else {
              this.gas += amt;
              this.charge(amt * C.PRECIO_GASOLINA, 'gasolina', true);
              this.fuelAcc += amt * C.PRECIO_GASOLINA;
              if (this.time % 0.6 < dt) this.ev.sfx('tanqueo');
            }
          }
        }
      } else if (e.kind === 'taller') {
        if (!e.warned && e.s - this.s < 160) {
          e.warned = true;
          this.ev.toast(T.taller, 'info');
        }
        if (!e.used && canStop && Math.abs(this.s - e.s) < 8 && this.latas < C.LATAS) {
          e.used = true;
          if (this.money >= C.TALLER_PRECIO) {
            this.latas++;
            this.charge(C.TALLER_PRECIO, 'multas');
            this.ev.toast('¡Latonería express! +1 lata', 'good');
            this.ev.sfx('record');
            this.busMesh.bodyMats.forEach((m) => m.color.setHex(this.latas === C.LATAS ? 0xffffff : 0xdddddd));
          } else {
            this.ev.toast('No le alcanza pa\'l mecánico', 'bad');
          }
        }
      }
    }
    if (!fueling && this.fuelAcc > 0) {
      this.ev.money(-this.fuelAcc);
      this.fuelAcc = 0;
    }
    this.fueling = fueling;
  }

  /** Tanquear con gente: se bajan todos insultando. Ya pagaron, así que no se pierde plata. */
  private paxBajanBravos() {
    const n = this.pax.length;
    this.pax = [];
    this.pending = 0;
    this.paradaT = 0;
    this.bajaron = 0;
    this.aprovechoHecho = false;
    for (let i = 0; i < Math.min(n, 6); i++) this.spawnWalker(false, i * 0.7);
    this.ev.toast(`¡Se bajaron ${n} bravos por tanquear con ellos!`, 'warn');
    this.ev.voice('tanqueo', true);
    const lines = [...INSULTOS_TANQUEO].sort(() => Math.random() - 0.5).slice(0, Math.min(3, n));
    lines.forEach((l, i) => setTimeout(() => this.ev.bubble(l, 'pax'), i * 900));
  }

  // ------------------------------------------------------------------ pito

  private horn() {
    if (this.hornCd > 0) return;
    this.hornCd = 0.6;
    this.ev.sfx('pito');
    for (const e of this.ents) {
      const ahead = e.s - this.s;
      if (ahead < 0 || ahead > 38) continue;
      if (e.kind === 'moto' && Math.abs(e.x - this.x) < 2 && e.toLane < 0) {
        const opts = [e.lane - 1, e.lane + 1].filter((l) => l >= 0 && l < C.LANES && l !== this.targetLane);
        if (opts.length) this.laneChange(e, pick(opts), 0, 0.45);
      } else if (e.kind === 'perro' && (e.state === 0 || e.state === 2) && ahead < C.PERRO_ASUSTA_M) {
        this.perroHuye(e);
        this.ev.sfx('ladrido', 0.8);
      } else if (e.kind === 'peaton' && e.state <= 1) {
        e.state = 1;
        e.cruise = 3.8;
      }
    }
  }

  // ------------------------------------------------------------------ entidades

  private laneChange(e: Ent, lane: number, blink: number, dur: number) {
    e.toLane = lane;
    e.blinkT = blink;
    e.laneT = 0;
    e.fromX = e.x;
    e.laneDur = dur;
  }

  private stepLane(e: Ent, dt: number) {
    if (e.toLane < 0) return;
    const blinkObj = e.bus ? (e.toLane < e.lane ? e.bus.blinkL : e.bus.blinkR) : e.obj.getObjectByName('blink');
    if (e.blinkT > 0) {
      e.blinkT -= dt;
      if (blinkObj) blinkObj.visible = this.time % 0.3 < 0.15;
      return;
    }
    e.laneT = Math.min(1, e.laneT + dt / e.laneDur);
    e.x = lerp(e.fromX, laneX(e.toLane), smooth(e.laneT));
    if (blinkObj) blinkObj.visible = this.time % 0.3 < 0.15;
    if (e.laneT >= 1) {
      e.lane = e.toLane;
      e.toLane = -1;
      if (blinkObj) blinkObj.visible = false;
    }
  }

  private laneFree(lane: number, s: number, self: Ent) {
    // nadie se mete al carril del bus si queda detrás o a su lado (solo se cierran bien adelante)
    if ((lane === this.lane || lane === this.targetLane) && s > this.s - 18 && s < this.s + 9) return false;
    return !this.ents.some((o) => o !== self && (o.kind === 'rival' || o.kind === 'moto' || o.kind === 'ladrones') && (o.lane === lane || o.toLane === lane) && Math.abs(o.s - s) < 12);
  }

  /**
   * Distancia libre detrás del bus si `e` viene atrás en su mismo carril (o -1 si no lo estorba).
   * El tráfico de atrás nunca embiste al jugador: frena o se cambia de carril.
   */
  private gapBehindBus(e: Ent) {
    if (e.s >= this.s) return -1;
    if (Math.abs(e.x - this.x) > (C.BUS_W + e.w) / 2 + 0.5) return -1;
    const gap = this.s - C.BUS_LEN / 2 - (e.s + e.len / 2);
    return gap < 18 ? Math.max(0, gap) : -1;
  }

  /** Carril libre para adelantar al bus por un lado. */
  private overtakeLane(e: Ent) {
    const opts = [e.lane - 1, e.lane + 1].filter((l) => l >= 0 && l < C.LANES && l !== this.lane && l !== this.targetLane && this.laneFree(l, e.s, e));
    return opts.length ? pick(opts) : -1;
  }

  private updateEnt(e: Ent, dt: number, d: number) {
    switch (e.kind) {
      case 'rival': {
        this.stepLane(e, dt);
        let target = e.cruise;
        if (!e.target && e.toLane < 0) {
          const g = this.ents.find((o) => o.kind === 'grupo' && !o.dead && !o.claimedBy && !o.used && o.count > 0 && o.s - e.s > 8 && o.s - e.s < 45);
          if (g && chance(0.85)) {
            e.target = g;
            g.claimedBy = e;
            if (e.lane !== C.RIGHT_LANE) this.laneChange(e, C.RIGHT_LANE, 0.6, 0.9);
          }
        }
        if (e.target) {
          const g = e.target;
          if (g.dead || g.count <= 0) {
            e.target = null;
          } else if (e.lane === C.RIGHT_LANE && e.toLane < 0) {
            const gap = g.s - (e.s + 2.5);
            if (gap < -3) {
              e.target = null;
              g.claimedBy = null;
            } else if (gap < 14) target = Math.max(0, gap * 0.6);
            if (Math.abs(gap) < 2.5 && e.v < 1) {
              e.t += dt;
              if (e.t > 0.45) {
                e.t = 0;
                g.count--;
                const sp = g.sprites.pop();
                if (sp) this.scene.remove(sp);
                if (g.count <= 0) {
                  g.dead = true;
                  e.target = null;
                  if (Math.abs(g.s - this.s) < 70) this.ev.toast(T.teRobaron, 'warn');
                  if (chance(0.6)) this.laneChange(e, 1, 0.6, 0.9);
                }
              }
            }
          }
        }
        // Se le cierra al jugador
        const behind = e.s - this.s;
        if (e.toLane < 0 && !e.target && behind > 8 && behind < 20 && Math.abs(e.lane - this.lane) === 1 && chance(dt * (0.15 + 0.35 * d))) {
          if (this.laneFree(this.lane, e.s, e)) this.laneChange(e, this.lane, 0.55, 0.8);
        }
        // Evita chocar con lo que lleva adelante
        for (const o of this.ents) {
          if (o === e || (o.kind !== 'rival' && o.kind !== 'moto' && o.kind !== 'ladrones')) continue;
          if (o.lane === e.lane && o.s > e.s && o.s - e.s < 14) target = Math.min(target, o.v);
        }
        const gapBus = this.gapBehindBus(e);
        if (gapBus >= 0) {
          target = Math.min(target, Math.max(0, this.v + (gapBus - 4) * 0.8));
          if (e.toLane < 0 && !e.target && this.v < e.cruise * 0.8) {
            const l = this.overtakeLane(e);
            if (l >= 0) this.laneChange(e, l, 0.5, 0.9);
          }
        }
        e.v = e.v < target ? Math.min(target, e.v + 3 * dt) : Math.max(target, e.v - 9 * dt);
        e.s += e.v * dt;
        // ¡Cerrón!
        if (!e.passed && this.s - C.BUS_LEN / 2 > e.s + e.len / 2) {
          e.passed = true;
          if (Math.abs(this.x - e.x) < 3.7 && this.v > e.v + 1.5 && !e.hit) {
            this.ev.toast(T.cerron, 'good');
            this.addMoney(C.CERRON_BONUS);
          }
        }
        if (e.bus) e.bus.body.rotation.z = e.toLane >= 0 && e.blinkT <= 0 ? (e.toLane > e.lane ? -0.04 : 0.04) : 0;
        break;
      }
      case 'moto': {
        this.stepLane(e, dt);
        e.t -= dt;
        if (e.t <= 0 && e.toLane < 0) {
          e.t = rand(1.3, 3) * lerp(1, 0.6, d);
          const opts = [e.lane - 1, e.lane + 1].filter((l) => l >= 0 && l < C.LANES);
          const l = pick(opts);
          if (this.laneFree(l, e.s, e)) this.laneChange(e, l, 0.5, 0.6);
        }
        if (!e.cruise) e.cruise = e.v;
        const gapM = this.gapBehindBus(e);
        if (gapM >= 0) {
          e.v = Math.min(e.cruise, Math.max(0, this.v + (gapM - 3) * 1.2));
          if (e.toLane < 0) {
            const l = this.overtakeLane(e);
            if (l >= 0) this.laneChange(e, l, 0.2, 0.5);
          }
        } else e.v = Math.min(e.cruise, e.v + 6 * dt);
        e.s += e.v * dt;
        e.obj.rotation.z = e.toLane >= 0 && e.blinkT <= 0 ? (e.toLane > e.lane ? -0.15 : 0.15) : 0;
        break;
      }
      case 'ladrones': {
        this.stepLane(e, dt);
        if (e.state === 0) {
          // Se acercan por detrás, más rápido que el bus
          e.v = Math.max(this.v + 9, 14);
          const gapL = this.gapBehindBus(e);
          if (gapL >= 0) {
            e.v = Math.min(e.v, this.v + gapL * 0.8);
            if (e.toLane < 0) {
              const l = this.overtakeLane(e);
              if (l >= 0) this.laneChange(e, l, 0, 0.35);
            }
          }
          if (e.s > this.s + C.BUS_LEN / 2 + 14) {
            e.state = 1;
            const lane = chance(0.65) ? this.targetLane : randi(0, C.LANES - 1);
            if (lane !== e.lane) this.laneChange(e, lane, 0, 0.4);
            this.ev.sfx('aviso');
          }
        } else if (e.state === 1) {
          e.v = Math.max(0, e.v - 10 * dt);
          if (e.v <= 0 && e.toLane < 0) {
            e.state = 2;
            e.t = C.ATRACO_PARADOS_S;
          }
        } else if (e.state === 2) {
          e.t -= dt;
          if (e.t <= 0) e.state = 3;
        } else {
          e.v = Math.min(28, e.v + 8 * dt);
        }
        e.s += e.v * dt;
        // brinco de alerta cuando están atravesados
        const sp = e.obj.children[0];
        sp.position.y = e.state === 2 ? Math.abs(Math.sin(this.time * 6)) * 0.12 : 0;
        const al = e.obj.getObjectByName('alerta');
        if (al) {
          al.visible = e.state < 3 && !e.hit;
          al.position.y = 2.5 + Math.sin(this.time * 8) * 0.12;
        }
        break;
      }
      case 'peaton': {
        const target = -e.side * (C.ROAD_HALF + 1);
        if (e.state === 0 && e.s - this.s < e.t) {
          e.state = 1;
          e.cruise = 1.5;
        }
        if (e.state === 1) {
          e.x += -e.side * e.cruise * dt;
          if ((e.side > 0 && e.x <= target) || (e.side < 0 && e.x >= target)) {
            e.x = target;
            e.state = 2;
          }
          e.obj.position.y = Math.abs(Math.sin(this.time * 9)) * 0.08;
        } else if (e.state === 3) {
          // susto: brinca al andén más cercano
          const side = e.x >= 0 ? 1 : -1;
          const goal = side * (C.ROAD_HALF + 1.4);
          e.x = lerp(e.x, goal, 1 - Math.exp(-dt * 8));
          e.life += dt;
          e.obj.position.y = Math.max(0, Math.sin(Math.min(1, e.life * 2) * Math.PI) * 1.4);
          if (e.life > 0.6) e.state = 2;
        }
        break;
      }
      case 'perro':
        this.updatePerro(e, dt);
        break;
      case 'piedra':
      case 'silla':
      case 'carreta':
        if (e.state === 1) {
          // volando tras el golpe
          e.vy -= 22 * dt;
          e.s += e.v * dt;
          e.obj.position.y = Math.max(0, e.obj.position.y + e.vy * dt);
          e.obj.rotation.x += e.spin * dt;
          e.obj.rotation.z += e.spin * 0.6 * dt;
          if (e.obj.position.y <= 0 && e.vy < 0) {
            e.vy = -e.vy * 0.35;
            e.v *= 0.6;
            if (Math.abs(e.vy) < 1) e.state = 2;
          }
        }
        break;
      case 'grupo': {
        e.wet = Math.max(0, e.wet - dt);
        e.sprites.forEach((sp, i) => {
          sp.position.y = 0.18 + Math.max(0, Math.sin(this.time * 7 + i * 1.7)) * 0.12;
          (sp.material as THREE.SpriteMaterial).color.setHex(e.wet > 0 ? 0x9fb8ff : 0xffffff);
        });
        break;
      }
      case 'walker': {
        e.life += dt;
        const k = clamp(e.life / e.dur, 0, 1);
        e.x = lerp(e.x1, e.x2, smooth(k));
        e.s = lerp(e.s1, e.s2, smooth(k));
        const sp = e.obj as THREE.Sprite;
        if (e.state === 1) {
          // subiendo: se encoge al entrar al bus
          sp.scale.set(0.875 * (1 - k * 0.6), 1.75 * (1 - k * 0.6), 1);
          if (k >= 1) e.dead = true;
        } else if (e.life > e.dur + 5) {
          e.dead = true;
        }
        sp.position.y = 0.18 + (k < 1 ? Math.abs(Math.sin(e.life * 12)) * 0.08 : 0);
        break;
      }
      default:
        break;
    }
    e.obj.position.set(e.x, e.obj.position.y, -e.s);
  }

  private collisions() {
    const hw = C.BUS_W / 2;
    const hl = C.BUS_LEN / 2;
    for (const e of this.ents) {
      if (e.dead || e.hit) continue;
      if (e.kind === 'grupo' || e.kind === 'walker' || e.kind === 'estacion' || e.kind === 'taller') continue;
      if (e.kind === 'reten') {
        if (!e.warned && e.s - this.s < 150) {
          e.warned = true;
          this.ev.toast(T.reten, 'warn');
          this.ev.sfx('aviso');
          this.ev.voice('reten');
        }
        if (!e.used && this.s > e.s) {
          e.used = true;
          this.reten();
        }
        continue;
      }
      const ox = Math.abs(e.x - this.x) < hw + e.w / 2 - 0.15;
      const os = Math.abs(e.s - this.s) < hl + e.len / 2 - 0.2;
      if (!ox || !os) continue;
      // Solo cuenta lo que el bus golpea con el frente. Lo que se mueve y llega por detrás
      // o por el costado nunca es culpa del conductor: se acomoda detrás y ya.
      if (MOVILES.has(e.kind)) {
        const deFrente = e.s - e.len / 2 > this.s + hl - 2.5 && this.v > 0.8;
        if (!deFrente) {
          if (e.s < this.s && (e.kind === 'rival' || e.kind === 'moto' || e.kind === 'ladrones')) {
            e.s = Math.min(e.s, this.s - hl - e.len / 2 - 0.1);
            e.v = Math.min(e.v, this.v);
          }
          continue;
        }
      }
      switch (e.kind) {
        case 'rival':
        case 'moto':
          if (this.invuln > 0) break;
          this.hit();
          if (e.kind === 'moto') {
            e.dead = true;
            this.fx.emit(e.x, 1, -e.s, 0xffffff, 10, { speed: 6, up: 4, g: 9, size: 0.4 });
          } else {
            e.v = Math.max(e.v, this.v + 3);
            e.hit = true;
          }
          break;
        case 'ladrones':
          if (e.state >= 1) this.atraco(e);
          break;
        case 'peaton':
          if (Math.abs(e.x) < C.ROAD_HALF && e.state !== 3) {
            e.hit = true;
            e.state = 3;
            e.life = 0;
            this.charge(C.SUSTO_PEATON, 'multas');
            this.racha = 0;
            this.ev.toast(T.susto, 'bad');
            this.ev.sfx('frenazo');
            this.v *= 0.6;
          }
          break;
        case 'hueco':
          e.hit = true;
          this.ev.sfx('hueco');
          this.shakeA = 0.5;
          this.fx.emit(e.x, 0.3, -e.s, 0x8d8d8d, 8, { speed: 3, up: 2, g: 6, size: 0.35 });
          if (this.kmh > C.HUECO_LATA_KMH && this.invuln <= 0) this.hit();
          else if (this.pax.length) this.ev.bubble(pick(QUEJAS_HUECO), 'pax');
          this.v *= 0.62;
          break;
        case 'charco':
          e.hit = true;
          this.ev.sfx('charco');
          this.fx.emit(e.x + 1.4, 0.4, -e.s, 0x9cc9ff, 18, { speed: 3, up: 3, g: 9, size: 0.45 });
          for (const g of this.ents) {
            if (g.kind === 'grupo' && Math.abs(g.s - e.s) < 12) {
              g.wet = 2.5;
              this.ev.bubble(pick(QUEJAS_CHARCO), 'pax');
            }
          }
          break;
        case 'piedra':
          e.hit = true;
          this.ev.sfx('piedra');
          this.shakeA = 1;
          this.fx.emit(e.x, 0.6, -e.s, 0x8a8178, 16, { speed: 6, up: 4, g: 10, size: 0.4 });
          if (this.invuln <= 0) this.hit();
          else this.v *= 0.6;
          if (this.pax.length && chance(0.6)) this.ev.bubble(pick(QUEJAS_PIEDRA), 'pax');
          break;
        case 'carreta':
          e.hit = true;
          this.ev.sfx('carreta');
          for (const c of [0xff8c1a, 0xffd23f, 0x7bc043, 0xe63946]) this.fx.emit(e.x, 1.4, -e.s, c, 7, { speed: 7, up: 7, g: 12, size: 0.38 });
          this.fling(e, 14);
          if (this.invuln <= 0) this.hit();
          this.ev.bubble(pick(QUEJAS_CARRETA), 'pax');
          break;
        case 'silla':
          e.hit = true;
          this.ev.sfx('plastico');
          this.fling(e, 18);
          this.shakeA = 0.35;
          this.v *= 0.82;
          this.ev.bubble(pick(QUEJAS_SILLA), 'pax');
          break;
        case 'perro':
          if (Math.abs(e.x) < C.ROAD_HALF && e.state !== 4) {
            e.hit = true;
            e.state = 4;
            e.life = 0;
            e.side = e.x >= 0 ? 1 : -1;
            this.charge(C.SUSTO_PERRO, 'multas');
            this.racha = 0;
            this.ev.toast('¡Casi atropella al perro!', 'bad');
            this.ev.sfx('ladrido');
            this.ev.sfx('frenazo', 0.6);
            this.ev.bubble(pick(QUEJAS_PERRO), 'pax');
            this.v *= 0.55;
          }
          break;
        case 'pimpina':
          e.dead = true;
          this.gas = Math.min(C.TANQUE, this.gas + C.PIMPINA_GAS);
          this.ev.toast('¡Pimpina! +gasolina', 'good');
          this.ev.sfx('moneda');
          break;
        default:
          break;
      }
    }
  }

  /** Sale volando hacia adelante, dando vueltas (sillas, carretas). */
  private fling(e: Ent, up: number) {
    e.state = 1;
    e.vy = up * rand(0.8, 1.1);
    e.v = this.v * 1.1 + 4;
    e.spin = rand(6, 11) * (Math.random() < 0.5 ? 1 : -1);
    e.x += rand(-0.8, 0.8);
  }

  private perroHuye(e: Ent) {
    e.state = 3;
    e.side = e.x >= 0 ? 1 : -1;
    if (Math.abs(e.x) < 0.5) e.side = Math.random() < 0.5 ? 1 : -1;
    e.lane = -1;
  }

  private updatePerro(e: Ent, dt: number) {
    const dog = e.obj.getObjectByName('dog')!;
    const zz = e.obj.getObjectByName('zzz')!;
    const tail = dog.getObjectByName('tail')!;
    const legs = [0, 1, 2, 3].map((i) => dog.getObjectByName('leg' + i)!);
    const ahead = e.s - this.s;
    let speed = 0;
    zz.visible = e.state === 0;
    if (e.state === 0) {
      // echado: patas recogidas, respirando
      dog.position.y = -0.55;
      dog.rotation.y = e.side > 0 ? 0 : Math.PI;
      legs.forEach((l) => (l.rotation.z = (Math.PI / 2) * (l.position.x > 0 ? 1 : -1)));
      dog.scale.y = 1.75 * (1 + Math.sin(this.time * 3) * 0.03);
      zz.position.y = 1.5 + Math.sin(this.time * 2) * 0.1;
      if (!this.perroHint && ahead < 70 && ahead > 0) {
        this.perroHint = true;
        this.ev.toast('¡Perro echado en la vía! Pítele', 'warn');
      }
    } else if (e.state === 1) {
      dog.rotation.y = e.side > 0 ? Math.PI : 0;
      tail.rotation.z = 0.7 + Math.sin(this.time * 14) * 0.4;
      if (ahead < e.t) e.state = 2;
    } else if (e.state === 2) {
      speed = 2.6; // cruzando tranquilo
      e.x -= e.side * speed * dt;
      if (Math.abs(e.x) > C.ROAD_HALF + 1.2 && Math.sign(e.x) === -e.side) e.state = 5;
    } else if (e.state === 3) {
      speed = 8; // corre al andén más cercano
      e.x += e.side * speed * dt;
      dog.rotation.y = e.side > 0 ? 0 : Math.PI;
      if (Math.abs(e.x) > C.ROAD_HALF + 1.4) e.state = 5;
    } else if (e.state === 4) {
      // brinco del susto (sale ileso)
      e.life += dt;
      e.x = lerp(e.x, e.side * (C.ROAD_HALF + 1.6), 1 - Math.exp(-dt * 7));
      dog.rotation.y = e.side > 0 ? 0 : Math.PI;
      dog.position.y = Math.max(0, Math.sin(Math.min(1, e.life * 1.6) * Math.PI) * 2.2);
      dog.rotation.x = Math.sin(e.life * 20) * 0.3;
      if (e.life > 0.7) e.state = 5;
    } else {
      dog.position.y = 0;
      dog.rotation.x = 0;
      tail.rotation.z = 0.7 + Math.sin(this.time * 16) * 0.5;
    }
    if (e.state >= 2) {
      zz.visible = false;
      dog.scale.y = 1.75;
      if (e.state !== 4) dog.position.y = 0;
      if (e.state === 2) dog.rotation.y = e.side > 0 ? Math.PI : 0;
    }
    if (speed > 0) {
      const sw = Math.sin(this.time * speed * 4);
      legs.forEach((l, i) => (l.rotation.z = (i === 0 || i === 3 ? sw : -sw) * 0.7));
      tail.rotation.z = 0.9 + Math.sin(this.time * 20) * 0.3;
    } else if (e.state !== 0) legs.forEach((l) => (l.rotation.z = 0));
  }

  private hit() {
    this.latas--;
    this.invuln = C.INVULN_S;
    this.racha = 0;
    this.v *= 0.45;
    this.shakeA = 1;
    this.ev.sfx('golpe');
    this.ev.toast('¡Totazo! −1 lata', 'bad');
    this.fx.emit(this.x, 1.5, -this.s - 4, 0xffd166, 12, { speed: 5, up: 3, g: 8, size: 0.35 });
    const tint = [0x777777, 0xaaaaaa, 0xdddddd, 0xffffff][this.latas] ?? 0xffffff;
    this.busMesh.bodyMats.forEach((m) => m.color.setHex(tint));
    if (this.latas <= 0) this.gameOver(T.finLatas);
  }

  private atraco(e: Ent) {
    e.hit = true;
    e.state = 3;
    e.v = 10;
    const robado = Math.max(0, this.money) * C.ATRACO_PORCENTAJE;
    this.money -= robado;
    this.stats.robado += robado;
    this.racha = 0;
    this.freeze = C.ATRACO_FRENO_S;
    this.shakeA = 0.8;
    this.ev.sfx('atraco');
    this.ev.toast(robado > 0 ? `${T.atraco} Se llevaron ${plata(robado)}` : `${T.atraco} …pero no había nada`, 'big');
    this.ev.bubble(pick(GRITOS_ATRACO), 'ladron');
    this.ev.voice('atraco', true);
    if (robado > 0) this.ev.money(-robado);
  }

  private reten() {
    let multa = 0;
    const extra = this.pax.length - C.CUPO;
    if (extra > 0) multa += extra * C.MULTA_SOBRECUPO_PAX;
    if (this.kmh > C.RETEN_LIMITE_KMH) multa += C.MULTA_VELOCIDAD;
    if (multa > 0) {
      this.charge(multa, 'multas');
      this.ev.toast(`${T.multa}: ${extra > 0 ? 'sobrecupo' : ''}${extra > 0 && this.kmh > C.RETEN_LIMITE_KMH ? ' y ' : ''}${this.kmh > C.RETEN_LIMITE_KMH ? 'exceso de velocidad' : ''}`, 'bad');
      this.ev.sfx('multa');
    } else {
      this.ev.toast('Pasó el retén limpio', 'good');
    }
  }

  private gameOver(razon: string) {
    this.running = false;
    this.ev.sfx('fin');
    this.audioEngine?.(0, false);
    this.ev.over({
      producido: this.money,
      distancia: this.s,
      pasajeros: this.stats.pasajeros,
      ganado: this.stats.ganado,
      descuentos: this.stats.descuentos,
      multas: this.stats.multas,
      gasolina: this.stats.gasolina,
      robado: this.stats.robado,
      razon,
      record: false,
    });
  }

  // ------------------------------------------------------------------ aparición

  private add(e: Ent) {
    e.obj.position.set(e.x, e.obj.position.y, -e.s);
    this.scene.add(e.obj);
    this.ents.push(e);
    return e;
  }

  private nearStructure(s: number, gap = 40) {
    return this.ents.some((e) => (e.kind === 'estacion' || e.kind === 'taller' || e.kind === 'reten') && Math.abs(e.s - s) < gap);
  }

  private spawnAhead() {
    const horizon = this.s + C.VIEW_AHEAD - 5;
    const d = clamp(this.s / C.DIFICULTAD_M, 0, 1);
    // espaciado de obstáculos: holgado al arrancar, se aprieta con la distancia
    const k = lerp(1, 0.55, d) * lerp(1.5, 1, clamp(this.s / 800, 0, 1));
    const N = this.next;

    while (N.estacion < horizon) {
      this.spawnEstacion(N.estacion);
      N.estacion += C.ESTACION_CADA;
    }
    while (N.taller < horizon) {
      if (this.latas < C.LATAS && !this.nearStructure(N.taller, 60)) this.spawnTaller(N.taller);
      N.taller += C.TALLER_CADA * rand(0.8, 1.2);
    }
    while (N.reten < horizon) {
      if (!this.nearStructure(N.reten, 80)) this.spawnReten(N.reten);
      N.reten += rand(700, 1100);
    }
    while (N.grupo < horizon) {
      if (!this.nearStructure(N.grupo, 18)) this.spawnGrupo(N.grupo);
      N.grupo += rand(C.GRUPO_CADA_MIN, C.GRUPO_CADA_MAX) * lerp(1, 1.15, d);
    }
    while (N.hueco < horizon) {
      this.spawnStatic('hueco', N.hueco);
      N.hueco += rand(110, 210) * k;
    }
    while (N.charco < horizon) {
      this.spawnStatic('charco', N.charco);
      N.charco += rand(120, 220) * k;
    }
    while (N.piedra < horizon) {
      this.spawnObstaculo('piedra', N.piedra);
      N.piedra += rand(190, 330) * k;
    }
    while (N.silla < horizon) {
      this.spawnObstaculo('silla', N.silla);
      N.silla += rand(300, 520) * k;
    }
    while (N.carreta < horizon) {
      this.spawnObstaculo('carreta', N.carreta);
      N.carreta += rand(450, 750) * k;
    }
    while (N.perro < horizon) {
      this.spawnPerro(N.perro);
      N.perro += rand(260, 460) * k;
    }
    while (N.pimpina < horizon) {
      this.spawnPimpina(N.pimpina);
      N.pimpina += rand(900, 1500);
    }
    while (N.rival < horizon) {
      this.spawnRival(N.rival);
      N.rival += rand(150, 300) * k;
    }
    while (N.moto < horizon) {
      this.spawnMoto(N.moto);
      N.moto += rand(150, 290) * k;
    }
    while (N.peaton < horizon) {
      this.spawnPeaton(N.peaton);
      N.peaton += rand(90, 190) * k;
    }
    // Los atracadores llegan desde atrás: se programan por distancia recorrida
    if (this.s > N.ladrones) {
      this.spawnLadrones();
      N.ladrones = this.s + rand(C.ATRACO_CADA_MIN, C.ATRACO_CADA_MAX) * lerp(1, 0.7, d);
    }
  }

  private freeLane(s: number) {
    const lanes = [0, 1, 2].filter((l) => !this.ents.some((e) => BLOQUEA.has(e.kind) && e.lane === l && Math.abs(e.s - s) < 12));
    // nunca bloquear los 3 carriles
    return lanes.length >= 2 ? pick(lanes) : -1;
  }

  private spawnStatic(kind: 'hueco' | 'charco', s: number) {
    const lane = this.freeLane(s);
    if (lane < 0) return;
    const m = kind === 'hueco' ? decal(this.art.hueco, 1.8, 1.8) : decal(this.art.charco, 2.4, 2);
    const g = new THREE.Group();
    g.add(m);
    const e = new Ent(kind, s, g);
    e.lane = lane;
    e.x = laneX(lane) + rand(-0.5, 0.5);
    e.w = kind === 'hueco' ? 1.3 : 1.8;
    e.len = kind === 'hueco' ? 1.3 : 1.6;
    this.add(e);
  }

  private spawnObstaculo(kind: 'piedra' | 'silla' | 'carreta', s: number) {
    if (this.nearStructure(s, 30)) return;
    const lane = this.freeLane(s);
    if (lane < 0) return;
    const mesh = kind === 'piedra' ? piedraMesh(this.art) : kind === 'silla' ? sillaMesh(this.art) : carretaMesh(this.art);
    const e = new Ent(kind, s, mesh);
    e.lane = lane;
    e.x = laneX(lane) + rand(-0.3, 0.3);
    e.w = kind === 'carreta' ? 1.7 : kind === 'piedra' ? 1.6 : 1.3;
    e.len = kind === 'carreta' ? 2.4 : kind === 'piedra' ? 1.4 : 1.1;
    mesh.rotation.y = kind === 'silla' ? rand(-0.6, 0.6) : kind === 'carreta' ? rand(-0.15, 0.15) : 0;
    this.add(e);
  }

  /** Perro: o está echado en un carril (se despierta con el pito) o cruza cuando se acerca el bus. */
  private spawnPerro(s: number) {
    const sleeping = Math.random() < 0.55;
    const e = new Ent('perro', s, perroMesh(this.art));
    e.w = 1.6;
    e.len = 1.6;
    if (sleeping) {
      const lane = this.freeLane(s);
      if (lane < 0) return;
      e.lane = lane;
      e.x = laneX(lane);
      e.state = 0;
      e.side = Math.random() < 0.5 ? 1 : -1;
    } else {
      e.side = Math.random() < 0.5 ? 1 : -1;
      e.x = e.side * (C.ROAD_HALF + 1.2);
      e.lane = -1;
      e.state = 1;
      e.t = rand(30, 48);
    }
    this.add(e);
  }

  private spawnPimpina(s: number) {
    const lane = this.freeLane(s);
    if (lane < 0) return;
    const e = new Ent('pimpina', s, pimpinaMesh(this.art));
    e.lane = lane;
    e.x = laneX(lane);
    e.w = 1;
    e.len = 1;
    this.add(e);
  }

  private spawnGrupo(s: number) {
    const r = Math.random();
    const n = r < 0.25 ? 1 : r < 0.6 ? 2 : r < 0.85 ? 3 : 4;
    const g = new THREE.Group();
    const e = new Ent('grupo', s, g);
    e.x = 0;
    e.count = n;
    const zone = zoneBox(0xffd60a, C.LANE_W - 0.5, C.PICKUP_RANGE * 1.6);
    zone.position.set(laneX(C.RIGHT_LANE), 0, 2.5);
    zone.name = 'zone';
    g.add(zone);
    for (let i = 0; i < n; i++) {
      const sp = personSprite(pick(this.art.pasajeros));
      sp.position.set(C.ROAD_HALF + 0.8 + (i % 2) * 0.7, 0.18, i * 0.8 - (n - 1) * 0.4);
      g.add(sp);
      e.sprites.push(sp);
    }
    this.add(e);
  }

  private spawnRival(s: number) {
    const lane = this.freeLane(s);
    if (lane < 0) return;
    const bus = makeBus(this.art, randi(1, 3));
    const e = new Ent('rival', s, bus.root);
    e.bus = bus;
    e.lane = lane;
    e.x = laneX(lane);
    e.w = C.BUS_W;
    e.len = C.BUS_LEN;
    const d = clamp(this.s / C.DIFICULTAD_M, 0, 1);
    e.cruise = rand(26, 38 + 10 * d) * KMH;
    e.v = e.cruise;
    this.add(e);
  }

  private spawnMoto(s: number) {
    const lane = this.freeLane(s);
    if (lane < 0) return;
    const e = new Ent('moto', s, riderMesh(this.art, false));
    e.lane = lane;
    e.x = laneX(lane);
    e.w = 0.9;
    e.len = 2;
    e.v = rand(22, 32) * KMH;
    e.t = rand(0.8, 2);
    this.add(e);
  }

  private spawnLadrones() {
    const opts = [0, 1, 2].filter((l) => l !== this.targetLane);
    const lane = pick(opts);
    const e = new Ent('ladrones', this.s - 22, riderMesh(this.art, true));
    e.lane = lane;
    e.x = laneX(lane);
    e.w = 1.2;
    e.len = 2.2;
    e.v = this.v + 9;
    this.add(e);
    this.ev.toast(T.motoSospechosa, 'warn');
  }

  private spawnPeaton(s: number) {
    const side = Math.random() < 0.5 ? 1 : -1;
    const sp = personSprite(pick(this.art.peatones));
    const g = new THREE.Group();
    g.add(sp, shadow(this.art, 0.8, 0.8));
    const e = new Ent('peaton', s, g);
    e.side = side;
    e.x = side * (C.ROAD_HALF + 1);
    e.w = 0.7;
    e.len = 0.7;
    e.t = rand(32, 55); // distancia a la que arranca a cruzar
    this.add(e);
  }

  private spawnEstacion(s: number) {
    const e = new Ent('estacion', s, estacionMesh(this.art));
    this.add(e);
  }
  private spawnTaller(s: number) {
    const e = new Ent('taller', s, tallerMesh(this.art));
    this.add(e);
  }
  private spawnReten(s: number) {
    const e = new Ent('reten', s, retenMesh(this.art));
    this.add(e);
  }

  /** Pasajero que se sube: camina del andén a la puerta. */
  private boardWalker(sp: THREE.Sprite, g: Ent) {
    const wp = new THREE.Vector3();
    sp.getWorldPosition(wp);
    g.obj.remove(sp);
    sp.position.set(0, 0.18, 0);
    const e = new Ent('walker', -wp.z, sp);
    e.state = 1;
    e.x1 = wp.x;
    e.s1 = -wp.z;
    e.x2 = this.x + C.BUS_W / 2;
    e.s2 = this.s + 2.5;
    e.x = e.x1;
    e.dur = 0.32;
    this.add(e);
  }

  /** Pasajero que se baja: sale por la puerta y se queda en el andén. */
  private spawnWalker(_board: boolean, offset = 0) {
    const sp = personSprite(pick(this.art.peatones));
    const e = new Ent('walker', this.s + 2.5, sp);
    e.state = 0;
    e.x1 = this.x + C.BUS_W / 2;
    e.s1 = this.s + 2.5 - offset;
    e.x2 = C.ROAD_HALF + 1.2 + rand(0, 1);
    e.s2 = e.s1 + rand(-1.5, 1.5);
    e.x = e.x1;
    e.dur = 0.6;
    this.add(e);
  }

  // ------------------------------------------------------------------ bus y cámara

  private placeBus() {
    const b = this.busMesh;
    b.root.position.set(this.x, 0, -this.s);
    b.body.rotation.z = this.tilt;
    b.body.rotation.x = this.input.brake && this.v > 1 ? -0.025 : this.input.gas ? 0.012 : 0;
    b.root.visible = this.invuln <= 0 || this.time % 0.2 < 0.12;
    const turning = Math.abs(laneX(this.targetLane) - this.x) > 0.1;
    const blink = this.time % 0.3 < 0.15;
    b.blinkL.visible = turning && laneX(this.targetLane) < this.x && blink;
    b.blinkR.visible = (turning && laneX(this.targetLane) > this.x && blink) || (this.pending > 0 && this.stopped && this.rightLane && blink);
  }

  updateCamera(dt: number, aspect: number) {
    const cam = this.camera;
    // En vertical se aleja y sube para que quepan los tres carriles.
    const portrait = aspect < 1;
    const back = portrait ? 17 : 13.5;
    const up = portrait ? 13.5 : 8.4;
    const look = portrait ? 7 : 11;
    const follow = portrait ? 0.8 : 0.55;
    const shake = this.shakeA;
    this.shakeA = Math.max(0, this.shakeA - dt * 2.5);
    const sx = (Math.random() - 0.5) * shake * 0.5;
    const sy = (Math.random() - 0.5) * shake * 0.4;
    cam.position.set(this.x * follow + sx, up + sy, -this.s + back);
    cam.lookAt(this.x * (follow - 0.2), 0.6, -this.s - look);
    const halfW = 7.2;
    const dist = Math.hypot(back + look, up);
    const fov = (2 * Math.atan(halfW / (aspect * dist)) * 180) / Math.PI;
    const f = clamp(fov, 52, 78) + clamp((this.kmh - 45) * 0.09, 0, 7);
    if (Math.abs(cam.fov - f) > 0.1) {
      cam.fov = f;
      cam.updateProjectionMatrix();
    }
  }

  /** Posición en pantalla del techo del bus (para las burbujas de diálogo). */
  busScreen(out: THREE.Vector3) {
    out.set(this.x, 3.6, -this.s - 1);
    return out.project(this.camera);
  }
}

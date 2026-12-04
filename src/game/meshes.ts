// Constructores de mallas: busetas, sprites, calcomanías del piso y estructuras de borde.
import * as THREE from 'three';
import { C } from '../config';
import type { Art } from './art';

const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.36, 10);
wheelGeo.rotateZ(Math.PI / 2);
const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
const blinkGeo = new THREE.BoxGeometry(0.25, 0.18, 0.08);
const blinkMat = new THREE.MeshBasicMaterial({ color: 0xffa000 });

export interface BusMesh {
  root: THREE.Group;
  body: THREE.Group; // se inclina en los giros
  blinkL: THREE.Mesh;
  blinkR: THREE.Mesh;
  bodyMats: THREE.MeshLambertMaterial[];
}

export function makeBus(art: Art, livery: number): BusMesh {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const sideMat = new THREE.MeshLambertMaterial({ map: art.busSide[livery] });
  const rearMat = new THREE.MeshLambertMaterial({ map: art.busRear[livery] });
  const roofMat = new THREE.MeshLambertMaterial({ map: art.busRoof[livery] });
  const plain = new THREE.MeshLambertMaterial({ color: 0x333333 });
  // caras: +x, -x, +y, -y, +z (trasera: la cámara va detrás), -z (frente)
  const mats = [sideMat, sideMat, roofMat, plain, rearMat, sideMat];
  const box = new THREE.Mesh(new THREE.BoxGeometry(C.BUS_W, 2.6, C.BUS_LEN), mats);
  box.position.y = 0.45 + 1.3;
  body.add(box);
  for (const [x, z] of [[-1.05, -3], [1.05, -3], [-1.05, 3.1], [1.05, 3.1]]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(x, 0.48, z);
    root.add(w);
  }
  const blinkL = new THREE.Mesh(blinkGeo, blinkMat);
  blinkL.position.set(-1.1, 1.2, C.BUS_LEN / 2 + 0.03);
  const blinkR = blinkL.clone();
  blinkR.position.x = 1.1;
  blinkL.visible = blinkR.visible = false;
  body.add(blinkL, blinkR);
  root.add(shadow(art, C.BUS_W + 1, C.BUS_LEN + 1));
  return { root, body, blinkL, blinkR, bodyMats: [sideMat, rearMat, roofMat] };
}

export function shadow(art: Art, w: number, l: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: art.blob, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  m.renderOrder = 1;
  return m;
}

/** Sprite con el pie anclado al piso. */
export function sprite(map: THREE.Texture, h: number, aspect: number) {
  const mat = new THREE.SpriteMaterial({ map, transparent: true, alphaTest: 0.1, fog: true });
  const s = new THREE.Sprite(mat);
  s.center.set(0.5, 0);
  s.scale.set(h * aspect, h, 1);
  return s;
}

export function personSprite(map: THREE.Texture) {
  return sprite(map, 1.75, 0.5);
}

export function riderMesh(art: Art, robbers: boolean) {
  const g = new THREE.Group();
  const sp = robbers ? sprite(art.ladrones, 2.3, 200 / 240) : sprite(art.moto, 1.9, 160 / 200);
  g.add(sp);
  g.add(shadow(art, 1.4, 2.4));
  const bl = new THREE.Mesh(blinkGeo, blinkMat);
  bl.position.set(0, 0.9, 0.5);
  bl.visible = false;
  bl.name = 'blink';
  g.add(bl);
  if (robbers) {
    const al = sprite(art.alerta, 0.7, 1);
    al.position.y = 2.5;
    al.name = 'alerta';
    g.add(al);
  }
  return g;
}

export function decal(map: THREE.Texture, w: number, l: number, y = 0.025) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  return m;
}

/** Caja punteada pintada en el carril (zona de parada). */
export function zoneBox(color: number, w: number, l: number) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false });
  const t = 0.22;
  for (const [x, z, sw, sl] of [
    [0, -l / 2, w, t], [0, l / 2, w, t], [-w / 2, 0, t, l], [w / 2, 0, t, l],
  ]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sl), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.03, z);
    g.add(m);
  }
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false }));
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.028;
  g.add(fill);
  return g;
}

function signBoard(map: THREE.Texture, w: number, h: number, poleH: number) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, poleH, 6), new THREE.MeshLambertMaterial({ color: 0x777777 }));
  pole.position.y = poleH / 2;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
  board.position.y = poleH + h / 2;
  board.rotation.y = 0;
  g.add(pole, board);
  return g;
}

const coneGeo = new THREE.ConeGeometry(0.25, 0.7, 8);
const coneMat = new THREE.MeshLambertMaterial({ color: 0xff6d00 });

export function estacionMesh(art: Art) {
  const g = new THREE.Group();
  const x0 = C.ROAD_HALF + C.WALK_W / 2;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(C.WALK_W + 1.5, 0.5, C.ESTACION_LARGO), [
    new THREE.MeshLambertMaterial({ color: 0xe63946 }), new THREE.MeshLambertMaterial({ color: 0xe63946 }),
    new THREE.MeshLambertMaterial({ color: 0xf1faee }), new THREE.MeshLambertMaterial({ color: 0xf1faee }),
    new THREE.MeshLambertMaterial({ color: 0xe63946 }), new THREE.MeshLambertMaterial({ color: 0xe63946 }),
  ]);
  roof.position.set(x0 - 0.4, 4.6, 0);
  g.add(roof);
  const pillarMat = new THREE.MeshLambertMaterial({ color: 0xf1faee });
  for (const z of [-C.ESTACION_LARGO / 2 + 1, C.ESTACION_LARGO / 2 - 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.4, 0.35), pillarMat);
    p.position.set(x0 + 0.6, 2.2 + 0.18, z);
    g.add(p);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.5, 0.9), new THREE.MeshLambertMaterial({ color: 0xffd166 }));
    pump.position.set(x0 - 0.3, 0.75 + 0.18, z * 0.45);
    g.add(pump);
  }
  const sign = signBoard(art.signEstacion, 3.2, 1.6, 4.2);
  sign.position.set(C.ROAD_HALF + 0.6, 0.18, C.ESTACION_LARGO / 2 + 6);
  g.add(sign);
  const zone = zoneBox(0xffd60a, C.LANE_W - 0.3, C.ESTACION_LARGO);
  zone.position.x = C.LANE_W;
  g.add(zone);
  return g;
}

export function tallerMesh(art: Art) {
  const g = new THREE.Group();
  const sign = signBoard(art.signTaller, 3, 1.5, 3.6);
  sign.position.set(C.ROAD_HALF + 0.6, 0.18, 0);
  g.add(sign);
  // llantas apiladas
  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.2, 6, 12), new THREE.MeshLambertMaterial({ color: 0x222222 }));
  for (let i = 0; i < 3; i++) {
    const t = tire.clone();
    t.rotation.x = Math.PI / 2;
    t.position.set(C.ROAD_HALF + 1.8, 0.4 + i * 0.4, -3);
    g.add(t);
  }
  const zone = zoneBox(0x4cc9f0, C.LANE_W - 0.3, 12);
  zone.position.x = C.LANE_W;
  g.add(zone);
  return g;
}

export function retenMesh(art: Art) {
  const g = new THREE.Group();
  const sign = signBoard(art.signReten, 2.6, 1.3, 2.2);
  sign.position.set(C.ROAD_HALF + 1.2, 0.18, 4);
  g.add(sign);
  for (let i = 0; i < 2; i++) {
    const a = personSprite(art.agente);
    a.position.set(C.ROAD_HALF + 1 + i * 1.1, 0.18, -i * 2);
    g.add(a);
  }
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(coneGeo, coneMat);
    c.position.set(C.ROAD_HALF - 0.4, 0.35, -8 + i * 3);
    g.add(c);
  }
  return g;
}

export function pimpinaMesh(art: Art) {
  const g = new THREE.Group();
  g.add(sprite(art.pimpina, 0.9, 96 / 128));
  g.add(shadow(art, 0.9, 0.9));
  return g;
}

// ---------------------------------------------------------------- obstáculos 3D chistosos

const lam = (color: number, flat = false) => new THREE.MeshLambertMaterial({ color, flatShading: flat });
const box = (w: number, h: number, l: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m);

/** Piedrón en la vía: rocas facetadas. */
export function piedraMesh(art: Art) {
  const g = new THREE.Group();
  const mats = [lam(0x8a8178, true), lam(0x6f675f, true), lam(0x9c948a, true)];
  const big = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), mats[0]);
  big.scale.set(1.1, 0.8, 1);
  big.position.y = 0.55;
  big.rotation.set(Math.random(), Math.random() * 3, 0.3);
  g.add(big);
  for (let i = 0; i < 2; i++) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), mats[1 + i]);
    r.position.set(i ? 0.75 : -0.7, 0.28, i ? 0.35 : -0.3);
    r.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    g.add(r);
  }
  g.add(shadow(art, 2.4, 2));
  return g;
}

let zzzTex: THREE.CanvasTexture | null = null;
function zzz() {
  if (zzzTex) return zzzTex;
  const c = document.createElement('canvas');
  c.width = 96; c.height = 64;
  const x = c.getContext('2d')!;
  x.font = 'bold 30px sans-serif';
  x.lineWidth = 6; x.strokeStyle = '#2b1d14'; x.fillStyle = '#fff';
  for (const [t, px, py, sz] of [['z', 8, 56, 22], ['z', 34, 42, 28], ['Z', 62, 30, 34]] as const) {
    x.font = `bold ${sz}px sans-serif`;
    x.strokeText(t, px, py); x.fillText(t, px, py);
  }
  zzzTex = new THREE.CanvasTexture(c);
  zzzTex.colorSpace = THREE.SRGBColorSpace;
  return zzzTex;
}

const PERRO_COLORES = [[0xc06a1f, 0x6e3510], [0xe0b35a, 0x8a5a24], [0x4a3a33, 0x1a1514], [0xd98b3a, 0xf3e3c3]];

/** Perro callejero de cubos. Patas y cola con nombre para animarlas. Mira hacia +x. */
export function perroMesh(art: Art) {
  const root = new THREE.Group();
  const dog = new THREE.Group();
  dog.name = 'dog';
  root.add(dog);
  const [c1, c2] = PERRO_COLORES[Math.floor(Math.random() * PERRO_COLORES.length)];
  const fur = lam(c1), dark = lam(c2), nose = lam(0x111111);
  const body = box(1.0, 0.45, 0.45, fur);
  body.position.y = 0.62;
  dog.add(body);
  const head = box(0.42, 0.4, 0.4, fur);
  head.position.set(0.62, 0.92, 0);
  dog.add(head);
  const snout = box(0.24, 0.2, 0.26, dark);
  snout.position.set(0.88, 0.84, 0);
  dog.add(snout);
  const n = box(0.08, 0.08, 0.1, nose);
  n.position.set(1.01, 0.9, 0);
  dog.add(n);
  for (const z of [-0.15, 0.15]) {
    const ear = box(0.12, 0.2, 0.1, dark);
    ear.position.set(0.55, 1.16, z);
    ear.rotation.x = z * 1.2;
    dog.add(ear);
    const eye = box(0.04, 0.07, 0.07, nose);
    eye.position.set(0.84, 1.0, z * 0.8);
    dog.add(eye);
  }
  const legGeo = new THREE.BoxGeometry(0.13, 0.42, 0.13);
  legGeo.translate(0, -0.21, 0);
  [[0.36, -0.15], [0.36, 0.15], [-0.36, -0.15], [-0.36, 0.15]].forEach(([x, z], i) => {
    const l = new THREE.Mesh(legGeo, i % 2 ? fur : dark);
    l.position.set(x, 0.45, z);
    l.name = 'leg' + i;
    dog.add(l);
  });
  const tailGeo = new THREE.BoxGeometry(0.1, 0.4, 0.1);
  tailGeo.translate(0, 0.2, 0);
  const tail = new THREE.Mesh(tailGeo, dark);
  tail.position.set(-0.5, 0.78, 0);
  tail.rotation.z = 0.7;
  tail.name = 'tail';
  dog.add(tail);
  dog.scale.setScalar(1.75);
  const z = new THREE.Sprite(new THREE.SpriteMaterial({ map: zzz(), transparent: true, depthWrite: false }));
  z.scale.set(1.6, 1.06, 1);
  z.position.set(0.3, 2.0, 0);
  z.name = 'zzz';
  root.add(z);
  root.add(shadow(art, 2.4, 1.5));
  return root;
}

/** Carreta de frutas con sombrilla de colores. */
export function carretaMesh(art: Art) {
  const g = new THREE.Group();
  const cart = new THREE.Group();
  cart.name = 'cart';
  g.add(cart);
  const wood = lam(0x8d5a2b), woodDark = lam(0x5c3a1c);
  const bed = box(1.6, 0.5, 2.2, wood);
  bed.position.y = 0.95;
  cart.add(bed);
  for (const x of [-0.8, 0.8]) {
    const rail = box(0.08, 0.25, 2.2, woodDark);
    rail.position.set(x, 1.3, 0);
    cart.add(rail);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 10), woodDark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x * 1.08, 0.55, 0.2);
    cart.add(wheel);
  }
  for (const x of [-0.5, 0.5]) {
    const handle = box(0.08, 0.08, 1.2, woodDark);
    handle.position.set(x, 0.95, 1.6);
    cart.add(handle);
  }
  const fruitGeo = new THREE.IcosahedronGeometry(0.2, 0);
  const fruitMats = [0xff8c1a, 0xffd23f, 0x7bc043, 0xe63946, 0x6a994e].map((c) => lam(c, true));
  for (let i = 0; i < 26; i++) {
    const f = new THREE.Mesh(fruitGeo, fruitMats[i % fruitMats.length]);
    const row = Math.floor(i / 9);
    f.position.set((Math.random() - 0.5) * (1.3 - row * 0.35), 1.35 + row * 0.22, (Math.random() - 0.5) * (1.9 - row * 0.4));
    cart.add(f);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), lam(0xdddddd));
  pole.position.set(0, 2.1, -0.2);
  cart.add(pole);
  const slices = 8;
  for (let i = 0; i < slices; i++) {
    const s = new THREE.Mesh(
      new THREE.ConeGeometry(1.5, 0.6, 2, 1, true, (i / slices) * Math.PI * 2, (Math.PI * 2) / slices),
      new THREE.MeshLambertMaterial({ color: i % 2 ? 0xffd23f : 0xe63946, side: THREE.DoubleSide }),
    );
    s.position.set(0, 3.1, -0.2);
    cart.add(s);
  }
  g.add(shadow(art, 2.4, 3));
  return g;
}

/** Silla Rimax con balde "guardando el puesto". */
export function sillaMesh(art: Art) {
  const g = new THREE.Group();
  const chair = new THREE.Group();
  chair.name = 'cart';
  g.add(chair);
  const white = lam(0xf4f4f0);
  const seat = box(0.95, 0.08, 0.9, white);
  seat.position.y = 0.85;
  chair.add(seat);
  const back = box(0.95, 0.75, 0.07, white);
  back.position.set(0, 1.28, -0.42);
  back.rotation.x = -0.15;
  chair.add(back);
  for (const x of [-0.42, 0.42]) {
    const arm = box(0.07, 0.07, 0.8, white);
    arm.position.set(x, 1.12, -0.02);
    chair.add(arm);
    for (const z of [-0.38, 0.38]) {
      const leg = box(0.08, 0.85, 0.08, white);
      leg.position.set(x * 1.05, 0.42, z);
      leg.rotation.z = -Math.sign(x) * 0.08;
      chair.add(leg);
    }
  }
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.55, 10), lam(0xe63946));
  bucket.position.set(0.95, 0.28, 0.3);
  chair.add(bucket);
  chair.scale.setScalar(1.2);
  g.add(shadow(art, 2.2, 1.6));
  return g;
}

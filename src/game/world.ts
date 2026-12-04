// Mundo: calle infinita (texturas que se desplazan), andenes, edificios y decoración reciclados.
import * as THREE from 'three';
import { C } from '../config';
import { BARRIOS, type BarrioDef } from '../texts';
import { clamp, mixColor, pick, rand } from '../util';
import type { Art } from './art';

const ROAD_L = 280;
const BUILD_DEPTH = 8;

export const barrioIndexAt = (s: number) => Math.floor(Math.max(0, s) / C.BARRIO_LARGO) % BARRIOS.length;
export const barrioAt = (s: number): BarrioDef => BARRIOS[barrioIndexAt(s)];

interface Building {
  mesh: THREE.Mesh;
  s0: number;
  len: number;
  side: 1 | -1;
}
interface Prop {
  obj: THREE.Object3D;
  s: number;
  side: 1 | -1;
}

export class World {
  readonly group = new THREE.Group();
  private road: THREE.Mesh;
  private walks: THREE.Mesh[] = [];
  private curbs: THREE.Mesh[] = [];
  private buildings: Building[] = [];
  private nextBuildS = { [1]: -30, [-1]: -30 } as Record<1 | -1, number>;
  private poles: Prop[] = [];
  private trees: Prop[] = [];
  private nextPoleS = -20;
  private nextTreeS = 5;
  private facadeMats = new Map<THREE.Texture, THREE.Material[]>();
  private wallMat = new THREE.MeshLambertMaterial({ color: 0xd8cbb8 });
  private roofMat = new THREE.MeshLambertMaterial({ color: 0x8a8076 });
  private walkMat: THREE.MeshLambertMaterial;
  private unitBox = new THREE.BoxGeometry(1, 1, 1);
  private currentBarrio = -1;
  readonly hemi: THREE.HemisphereLight;
  readonly sun: THREE.DirectionalLight;
  onBarrio: (b: BarrioDef) => void = () => {};

  constructor(private scene: THREE.Scene, private art: Art) {
    scene.add(this.group);
    scene.fog = new THREE.Fog(0xb9c4cc, 70, C.VIEW_AHEAD);
    scene.background = new THREE.Color(0xb9c4cc);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.6);
    this.sun = new THREE.DirectionalLight(0xfff2d6, 1.4);
    this.sun.position.set(-6, 12, 4);
    scene.add(this.hemi, this.sun);

    const roadW = C.ROAD_HALF * 2;
    const rt = art.asphalt;
    rt.repeat.set(1, ROAD_L / 10);
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(roadW, ROAD_L), new THREE.MeshLambertMaterial({ map: rt }));
    this.road.rotation.x = -Math.PI / 2;
    this.group.add(this.road);

    const wt = art.sidewalk.get('rola')!;
    this.walkMat = new THREE.MeshLambertMaterial({ map: wt });
    const curbMat = new THREE.MeshLambertMaterial({ color: 0xcfc8b8 });
    for (const side of [1, -1] as const) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(C.WALK_W, ROAD_L), this.walkMat);
      w.rotation.x = -Math.PI / 2;
      w.position.set(side * (C.ROAD_HALF + C.WALK_W / 2), 0.18, 0);
      this.walks.push(w);
      const c = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_L, 0.18), curbMat);
      c.rotation.y = side * -Math.PI / 2;
      c.position.set(side * C.ROAD_HALF, 0.09, 0);
      this.curbs.push(c);
      this.group.add(w, c);
    }
    // Suelo lejano para que no se vea el vacío entre edificios.
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, ROAD_L), new THREE.MeshLambertMaterial({ color: 0x7c7466 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.name = 'ground';
    this.group.add(ground);
  }

  reset() {
    for (const b of this.buildings) this.group.remove(b.mesh);
    for (const p of [...this.poles, ...this.trees]) this.group.remove(p.obj);
    this.buildings = [];
    this.poles = [];
    this.trees = [];
    this.nextBuildS = { [1]: -30, [-1]: -30 } as Record<1 | -1, number>;
    this.nextPoleS = -20;
    this.nextTreeS = 5;
    this.currentBarrio = -1;
  }

  update(busS: number) {
    const center = busS + ROAD_L / 2 - C.VIEW_BEHIND - 10;
    const back = center - ROAD_L / 2;
    this.road.position.z = -center;
    this.art.asphalt.offset.y = (back / 10) % 1;
    for (const w of this.walks) w.position.z = -center;
    for (const c of this.curbs) c.position.z = -center;
    const ground = this.group.getObjectByName('ground')!;
    ground.position.z = -center;
    const wt = this.walkMat.map!;
    wt.repeat.set(1, ROAD_L / C.WALK_W);
    wt.offset.y = (back / C.WALK_W) % 1;

    const ahead = busS + C.VIEW_AHEAD;
    const behind = busS - C.VIEW_BEHIND - 15;

    // Edificios
    this.buildings = this.buildings.filter((b) => {
      if (b.s0 + b.len < behind) {
        this.group.remove(b.mesh);
        return false;
      }
      return true;
    });
    for (const side of [1, -1] as const) {
      while (this.nextBuildS[side] < ahead) this.spawnBuilding(side);
    }

    // Postes de luz
    this.poles = this.poles.filter((p) => (p.s < behind ? (this.group.remove(p.obj), false) : true));
    while (this.nextPoleS < ahead) {
      for (const side of [1, -1] as const) this.poles.push(this.spawnPole(this.nextPoleS + (side > 0 ? 0 : 14), side));
      this.nextPoleS += 28;
    }
    // Árboles
    this.trees = this.trees.filter((p) => (p.s < behind ? (this.group.remove(p.obj), false) : true));
    while (this.nextTreeS < ahead) {
      const side = Math.random() < 0.5 ? 1 : -1;
      this.trees.push(this.spawnTree(this.nextTreeS, side));
      this.nextTreeS += rand(22, 48);
    }

    // Barrio actual: cielo, niebla y luz con transición suave
    const idx = barrioIndexAt(busS);
    const b = BARRIOS[idx];
    if (idx !== this.currentBarrio) {
      this.currentBarrio = idx;
      this.walkMat.map = this.art.sidewalk.get(b.id)!;
      this.walkMat.needsUpdate = true;
      this.onBarrio(b);
    }
    const into = (Math.max(0, busS) % C.BARRIO_LARGO) / C.BARRIO_LARGO;
    const next = BARRIOS[(idx + 1) % BARRIOS.length];
    const t = clamp((into - 0.88) / 0.12, 0, 1);
    const sky = mixColor(b.cielo, next.cielo, t);
    const fog = mixColor(b.niebla, next.niebla, t);
    (this.scene.background as THREE.Color).setHex(sky);
    this.scene.fog!.color.setHex(fog);
    this.hemi.intensity = 1.35 * (b.luz + (next.luz - b.luz) * t);
  }

  private facadeMaterials(tx: THREE.Texture) {
    let m = this.facadeMats.get(tx);
    if (!m) {
      const f = new THREE.MeshLambertMaterial({ map: tx });
      // orden de caras: +x, -x, +y, -y, +z, -z
      m = [f, f, this.roofMat, this.roofMat, this.wallMat, this.wallMat];
      this.facadeMats.set(tx, m);
    }
    return m;
  }

  private spawnBuilding(side: 1 | -1) {
    const s0 = this.nextBuildS[side];
    const b = barrioAt(s0 + 5);
    const len = rand(7.5, 11);
    const tall = b.id === 'rola' ? rand(1.0, 1.35) : rand(0.85, 1.1);
    const h = len * tall;
    const tx = pick(this.art.facades.get(b.id)!);
    const mats = this.facadeMaterials(tx);
    // La fachada solo se dibuja en la cara que mira a la calle; la otra lleva muro.
    const faceMats = side > 0 ? [this.wallMat, mats[1], mats[2], mats[3], mats[4], mats[5]] : [mats[0], this.wallMat, mats[2], mats[3], mats[4], mats[5]];
    const mesh = new THREE.Mesh(this.unitBox, faceMats);
    mesh.scale.set(BUILD_DEPTH, h, len);
    mesh.position.set(side * (C.ROAD_HALF + C.WALK_W + BUILD_DEPTH / 2), h / 2, -(s0 + len / 2));
    this.group.add(mesh);
    this.buildings.push({ mesh, s0, len, side });
    this.nextBuildS[side] = s0 + len + (Math.random() < 0.15 ? rand(1.5, 3) : 0.05);
  }

  private poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 6.5, 6);
  private armGeo = new THREE.BoxGeometry(1.6, 0.1, 0.1);
  private poleMat = new THREE.MeshLambertMaterial({ color: 0x9aa0a6 });
  private spawnPole(s: number, side: 1 | -1): Prop {
    const g = new THREE.Group();
    const p = new THREE.Mesh(this.poleGeo, this.poleMat);
    p.position.y = 3.25;
    const a = new THREE.Mesh(this.armGeo, this.poleMat);
    a.position.set(-side * 0.7, 6.3, 0);
    g.add(p, a);
    g.position.set(side * (C.ROAD_HALF + 0.45), 0.18, -s);
    this.group.add(g);
    return { obj: g, s, side };
  }

  private trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1, 6);
  private crownGeo = new THREE.IcosahedronGeometry(1, 0);
  private palmGeo = new THREE.ConeGeometry(1.6, 1.1, 7);
  private trunkMat = new THREE.MeshLambertMaterial({ color: 0x7a5236 });
  private leafMats = [0x3f8f3a, 0x2e7d32, 0x5aa832].map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
  private spawnTree(s: number, side: 1 | -1): Prop {
    const b = barrioAt(s);
    const g = new THREE.Group();
    const palm = b.id === 'cali' || b.id === 'costa';
    const h = palm ? rand(5, 7) : rand(3, 4.2);
    const trunk = new THREE.Mesh(this.trunkGeo, this.trunkMat);
    trunk.scale.set(1, h, 1);
    trunk.position.y = h / 2;
    const crown = new THREE.Mesh(palm ? this.palmGeo : this.crownGeo, pick(this.leafMats));
    if (palm) {
      crown.position.y = h;
      crown.rotation.x = Math.PI;
      crown.scale.set(1, 0.6, 1);
    } else {
      crown.position.y = h + 0.6;
      crown.scale.setScalar(rand(1.3, 1.8));
    }
    g.add(trunk, crown);
    g.position.set(side * (C.ROAD_HALF + C.WALK_W - 0.6), 0.18, -s);
    this.group.add(g);
    return { obj: g, s, side };
  }
}

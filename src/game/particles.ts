import * as THREE from 'three';

interface P {
  sp: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  g: number;
  grow: number;
}

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.7)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Particles {
  private pool: P[] = [];
  private active: P[] = [];
  private tex = dotTexture();

  constructor(private parent: THREE.Object3D, size = 90) {
    for (let i = 0; i < size; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false }));
      sp.visible = false;
      parent.add(sp);
      this.pool.push({ sp, vx: 0, vy: 0, vz: 0, life: 0, max: 1, g: 0, grow: 0 });
    }
  }

  emit(x: number, y: number, z: number, color: number, n: number, o: { speed?: number; up?: number; size?: number; life?: number; g?: number; grow?: number; back?: number } = {}) {
    for (let i = 0; i < n; i++) {
      const p = this.pool.pop();
      if (!p) return;
      const sp = o.speed ?? 2;
      p.vx = (Math.random() - 0.5) * sp;
      p.vy = (o.up ?? 1) * (0.5 + Math.random());
      p.vz = (Math.random() - 0.5) * sp + (o.back ?? 0);
      p.max = p.life = (o.life ?? 0.8) * (0.7 + Math.random() * 0.6);
      p.g = o.g ?? 0;
      p.grow = o.grow ?? 0.6;
      const s = (o.size ?? 0.5) * (0.7 + Math.random() * 0.6);
      p.sp.scale.set(s, s, 1);
      p.sp.position.set(x, y, z);
      (p.sp.material as THREE.SpriteMaterial).color.setHex(color);
      p.sp.visible = true;
      this.active.push(p);
    }
  }

  update(dt: number) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.sp.visible = false;
        this.active.splice(i, 1);
        this.pool.push(p);
        continue;
      }
      p.vy -= p.g * dt;
      p.sp.position.x += p.vx * dt;
      p.sp.position.y += p.vy * dt;
      p.sp.position.z += p.vz * dt;
      const k = 1 + p.grow * dt;
      p.sp.scale.multiplyScalar(k);
      (p.sp.material as THREE.SpriteMaterial).opacity = Math.min(1, (p.life / p.max) * 1.5);
    }
  }

  clear() {
    for (const p of this.active) {
      p.sp.visible = false;
      this.pool.push(p);
    }
    this.active.length = 0;
  }

  dispose() {
    this.clear();
    for (const p of this.pool) this.parent.remove(p.sp);
  }
}

// Entrada unificada: teclado, swipe táctil y botones en pantalla.

export class Input {
  gas = false;
  brake = false;
  private laneQueue: number[] = [];
  private hornQueued = false;
  onPause: () => void = () => {};
  onMute: () => void = () => {};
  /** Se llama en el primer gesto del usuario (para desbloquear audio). */
  onFirstGesture: () => void = () => {};
  private gestured = false;

  constructor(surface: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      this.gesture();
      if (e.repeat) return;
      switch (e.code) {
        case 'ArrowLeft': case 'KeyA': this.laneQueue.push(-1); break;
        case 'ArrowRight': case 'KeyD': this.laneQueue.push(1); break;
        case 'ArrowUp': case 'KeyW': this.gas = true; break;
        case 'ArrowDown': case 'KeyS': this.brake = true; break;
        case 'Space': case 'KeyH': this.hornQueued = true; break;
        case 'KeyP': case 'Escape': this.onPause(); break;
        case 'KeyM': this.onMute(); break;
        default: return;
      }
      e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.gas = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') this.brake = false;
    });
    window.addEventListener('blur', () => { this.gas = false; this.brake = false; });

    // Swipe horizontal en cualquier parte del área de juego.
    let sx = 0, sy = 0, id = -1, fired = false;
    surface.addEventListener('pointerdown', (e) => {
      this.gesture();
      id = e.pointerId; sx = e.clientX; sy = e.clientY; fired = false;
    });
    surface.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id || fired) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        this.laneQueue.push(dx > 0 ? 1 : -1);
        fired = true;
      }
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
    };
    surface.addEventListener('pointerup', end);
    surface.addEventListener('pointercancel', end);
  }

  /** Conecta un botón táctil que se mantiene presionado. */
  bindHold(el: HTMLElement, key: 'gas' | 'brake') {
    const on = (e: Event) => { e.preventDefault(); this.gesture(); this[key] = true; el.classList.add('on'); };
    const off = () => { this[key] = false; el.classList.remove('on'); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  bindTap(el: HTMLElement, fn: () => void) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.gesture(); fn(); });
  }

  horn() { this.hornQueued = true; }

  takeLane(): number {
    return this.laneQueue.shift() ?? 0;
  }
  takeHorn(): boolean {
    const h = this.hornQueued;
    this.hornQueued = false;
    return h;
  }
  reset() {
    this.laneQueue.length = 0;
    this.hornQueued = false;
    this.gas = false;
    this.brake = false;
  }

  private gesture() {
    if (this.gestured) return;
    this.gestured = true;
    this.onFirstGesture();
  }
}

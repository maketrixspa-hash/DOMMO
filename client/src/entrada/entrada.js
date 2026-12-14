// Estado de entrada común a teclado/mouse y controles táctiles.
export class Entrada {
  constructor() {
    this.ejes = { adelante: 0, derecha: 0 };
    this.teclasMov = { adelante: 0, atras: 0, izq: 0, der: 0 };
    this.joystick = { x: 0, y: 0, activo: false };
    this.mantener = { disparar: false, agachar: false, arrastrarse: false, caminar: false, apuntar: false, asomarIzq: false, asomarDer: false };
    this.pulsos = new Set(); // acciones de un solo toque: saltar, recargar, medir, vista, estilo, pausa
    this.dYaw = 0;
    this.dPitch = 0;
    this.apuntarAlternar = false; // en celular, "apuntar" alterna
  }

  pulsar(accion) { this.pulsos.add(accion); }
  // Apaga una acción alternada desde el juego (p. ej. arrastrarse tras una barrida) y avisa a los controles.
  soltar(accion) {
    if (!this.mantener[accion]) return;
    this.mantener[accion] = false;
    this.alCambiar?.(accion);
  }
  consumir(accion) { const s = this.pulsos.has(accion); this.pulsos.delete(accion); return s; }
  mirar(dx, dy) { this.dYaw += dx; this.dPitch += dy; }
  tomarMirada() { const r = [this.dYaw, this.dPitch]; this.dYaw = 0; this.dPitch = 0; return r; }

  // Asomarse: -1 izquierda, 1 derecha, 0 derecho (si se piden ambos lados, ninguno).
  inclinar() { return (this.mantener.asomarDer ? 1 : 0) - (this.mantener.asomarIzq ? 1 : 0); }

  movimiento() {
    if (this.joystick.activo) return { adelante: -this.joystick.y, derecha: this.joystick.x };
    const t = this.teclasMov;
    return { adelante: t.adelante - t.atras, derecha: t.der - t.izq };
  }

  reiniciar() {
    this.teclasMov = { adelante: 0, atras: 0, izq: 0, der: 0 };
    this.joystick = { x: 0, y: 0, activo: false };
    this.mantener = { disparar: false, agachar: false, arrastrarse: false, caminar: false, apuntar: false, asomarIzq: false, asomarDer: false };
    this.pulsos.clear();
    this.dYaw = this.dPitch = 0;
  }
}

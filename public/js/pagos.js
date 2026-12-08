// ═══════════════════════════════════════════════════════
// pagos.js  —  Formas de pago
//
// ── MOO: PATRÓN STRATEGY ─────────────────────────────
// Cada forma de pago es una CLASE con el mismo método procesar().
// El checkout no sabe cómo se paga: elige la estrategia y la ejecuta.
// Agregar una forma nueva (ej: QR) = crear otra clase y registrarla
// en ESTRATEGIAS_PAGO. Ni el checkout ni crearPedido() cambian.
//
// ── MOO: HERENCIA ────────────────────────────────────
// PagoEfectivo y PagoTransferencia heredan de EstrategiaPago.
// ═══════════════════════════════════════════════════════

/** Clase base: define el "contrato" que toda forma de pago debe cumplir. */
class EstrategiaPago {
  constructor(clave, etiqueta, descripcion, requiereComprobante) {
    this.clave = clave;
    this.etiqueta = etiqueta;
    this.descripcion = descripcion;
    this.requiereComprobante = requiereComprobante;
  }

  /** ¿Se puede usar ahora mismo? Cada estrategia lo decide a su manera (polimorfismo). */
  estaDisponible(contexto) {
    return true;
  }

  /**
   * @param {{archivo: File|null}} contexto
   * @returns {Promise<{forma_pago: string, comprobante_url: string|null}>}
   */
  async procesar(contexto) {
    throw new Error("procesar() debe implementarse en la subclase");
  }
}

class PagoEfectivo extends EstrategiaPago {
  constructor() {
    super("efectivo", "Efectivo",
          "Pagas al recibir tu pedido. No necesitas subir nada.", false);
  }

  async procesar() {
    return { forma_pago: this.clave, comprobante_url: null };
  }
}

class PagoTransferencia extends EstrategiaPago {
  constructor() {
    super("transferencia", "Transferencia",
          "Transfiere a la cuenta indicada y sube la foto del comprobante. " +
          "El administrador lo verifica antes de confirmar.",
          true);
  }

  // Solo se puede transferir si el admin ya registró al menos una cuenta
  estaDisponible({ cuentas }) {
    return cuentas.some(cuentaCompleta);
  }

  async procesar({ archivo, cuenta }) {
    if (!cuenta) throw new Error("Elige el banco al que vas a transferir");
    if (!archivo) throw new Error("Sube el comprobante de transferencia");
    const url = await subirImagen(archivo, "comprobantes");
    return {
      forma_pago:      this.clave,
      comprobante_url: url,
      // Copia del destino (no una referencia): así el admin sabe dónde verificar el pago
      cuenta_destino:  `${cuenta.banco} (…${cuenta.numero_cuenta.slice(-4)})`
    };
  }
}

// Registro de estrategias disponibles (clave → objeto)
const ESTRATEGIAS_PAGO = {
  efectivo:      new PagoEfectivo(),
  transferencia: new PagoTransferencia()
};

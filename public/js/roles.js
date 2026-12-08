// ═══════════════════════════════════════════════════════
// roles.js  —  Jerarquía de usuarios (MOO: HERENCIA)
//
//                    Usuario  (clase base, abstracta)
//                   /        \
//              Cliente        Repartidor
//                 |
//           Administrador
//
// ── ¿Por qué esta herencia está justificada? ─────────
//  • Usuario: los 3 roles comparten los mismos datos y comportamiento base
//    (nombre, apellido, correo, activo, nombreCompleto, puedeAcceder...).
//  • Cliente: es un usuario que compra.
//  • Administrador EXTIENDE a Cliente porque "puede hacer todo lo del
//    cliente" (catálogo, carrito, pedidos) y además gestiona el negocio.
//    Reutiliza los permisos del cliente con super.permisos.
//  • Repartidor NO es un cliente: no compra, solo entrega. Por eso hereda
//    directamente de Usuario.
//
// ── MOO: POLIMORFISMO ────────────────────────────────
//  rol, rutaInicial() y permisos se llaman igual en los 3 objetos, pero
//  cada subclase responde distinto. Quien los usa (auth.js, login) no
//  necesita saber de qué clase es el usuario: solo le pregunta.
// ═══════════════════════════════════════════════════════

class Usuario {
  constructor({ id = null, nombre, apellido, correo, activo = true }) {
    if (new.target === Usuario) {
      throw new Error("Usuario es abstracta: usa Cliente, Administrador o Repartidor");
    }
    this.id = id;
    this.nombre = nombre;
    this.apellido = apellido;
    this.correo = correo;
    this.activo = activo;
  }

  // ── Lo que cada subclase DEBE definir ──
  get rol()      { throw new Error("rol debe definirse en la subclase"); }
  get permisos() { throw new Error("permisos debe definirse en la subclase"); }
  rutaInicial()  { throw new Error("rutaInicial() debe definirse en la subclase"); }

  // ── Comportamiento compartido (se hereda tal cual) ──
  get nombreCompleto() {
    return `${this.nombre} ${this.apellido}`;
  }

  /** ¿Este usuario puede entrar a una página que permite estos roles? */
  puedeAcceder(rolesPermitidos) {
    return rolesPermitidos.includes(this.rol);
  }

  tienePermiso(permiso) {
    return this.permisos.includes(permiso);
  }

  /** Datos listos para guardar en Firestore (colección "usuarios"). */
  aDocumento() {
    return {
      nombre:   this.nombre,
      apellido: this.apellido,
      correo:   this.correo,
      rol:      this.rol,
      activo:   this.activo
    };
  }

  /**
   * Fábrica: convierte un documento de Firestore en el objeto de la
   * subclase correcta según su campo "rol". Devuelve null si el rol
   * no existe (así no se le da acceso a nadie por error).
   */
  static desdeDocumento(id, datos) {
    const Clase = CLASES_POR_ROL[datos.rol];
    return Clase ? new Clase({ id, ...datos }) : null;
  }
}

class Cliente extends Usuario {
  get rol() { return "cliente"; }

  get permisos() {
    return ["ver_catalogo", "hacer_pedidos", "ver_mis_pedidos", "cancelar_pedido_pendiente"];
  }

  rutaInicial() { return "/catalogo.html"; }
}

// El administrador "hace todo lo del cliente" → hereda de Cliente
class Administrador extends Cliente {
  get rol() { return "administrador"; }

  get permisos() {
    return [
      ...super.permisos,              // todo lo del cliente
      "acceder_panel_admin", "gestionar_pedidos", "gestionar_productos",
      "crear_usuarios", "ver_metricas"
    ];
  }

  rutaInicial() { return "/admin/dashboard.html"; }
}

class Repartidor extends Usuario {
  get rol() { return "repartidor"; }

  get permisos() {
    return ["ver_entregas_asignadas", "ver_ubicacion_exacta",
            "notificar_tiempo_estimado", "confirmar_entrega"];
  }

  rutaInicial() { return "/repartidor/entregas.html"; }
}

// Registro rol → clase (usado por Usuario.desdeDocumento)
const CLASES_POR_ROL = {
  cliente:       Cliente,
  administrador: Administrador,
  repartidor:    Repartidor
};

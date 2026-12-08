// ═══════════════════════════════════════════════════════
// db.js  —  Operaciones con Firestore
//
// ── MOO: ENCAPSULAMIENTO ─────────────────────────────
// Toda la lógica de la base de datos está aquí.
// Las páginas HTML solo llaman las funciones de abajo —
// no saben cómo funciona Firestore internamente.
//
// ── MOO: PATRÓN STATE ────────────────────────────────
// Los estados del pedido controlan qué puede pasar.
// Un pedido "entregado" no puede volver a "pendiente".
// ═══════════════════════════════════════════════════════


// ── PATRÓN STATE — transiciones válidas ──────────────
// Solo se puede cambiar al estado si está en la lista.
const TRANSICIONES_VALIDAS = {
  pendiente:          ["confirmado", "cancelado"],
  confirmado:         ["en_preparacion", "cancelado"],
  en_preparacion:     ["en_camino", "listo_para_retirar"],
  en_camino:          ["entregado"],
  listo_para_retirar: ["entregado"],
  entregado:          [],   // estado final
  cancelado:          []    // estado final
};

function puedeTransicionar(estadoActual, nuevoEstado) {
  return (TRANSICIONES_VALIDAS[estadoActual] || []).includes(nuevoEstado);
}

/**
 * Estados a los que SÍ puede pasar este pedido en concreto.
 * Un pedido de retiro nunca va "en camino"; uno de delivery nunca "listo para retirar".
 */
function estadosSiguientes(pedido) {
  const posibles = TRANSICIONES_VALIDAS[pedido.estado] || [];
  const noAplica = pedido.tipo === "retiro" ? "en_camino" : "listo_para_retirar";
  return posibles.filter(estado => estado !== noAplica);
}

// Etiquetas para mostrar en pantalla
const ETIQUETAS_ESTADO = {
  pendiente:          "Pendiente",
  confirmado:         "Confirmado",
  en_preparacion:     "En Preparación",
  en_camino:          "En Camino",
  listo_para_retirar: "Listo para retirar",
  entregado:          "Entregado",
  cancelado:          "Cancelado"
};

// Color de cada estado (Bootstrap) — lo usan Mis Pedidos, Pedidos admin y Dashboard
const COLOR_ESTADO = {
  pendiente:          "warning",
  confirmado:         "info",
  en_preparacion:     "primary",
  en_camino:          "secondary",
  listo_para_retirar: "primary",
  entregado:          "success",
  cancelado:          "danger"
};

// Datos de ejemplo para cargarDatosIniciales() (editables desde Firestore)
const ZONAS_INICIALES = [
  { id: "bloque-a", nombre: "Bloque A", tarifa: 0.50 },
  { id: "bloque-b", nombre: "Bloque B", tarifa: 0.50 },
  { id: "bloque-c", nombre: "Bloque C", tarifa: 0.75 },
  { id: "bloque-d", nombre: "Bloque D", tarifa: 0.75 },
  { id: "bloque-e", nombre: "Bloque E", tarifa: 1.00 }
];


const CATEGORIAS_INICIALES = [
  { id: "verduras", nombre: "Verduras", descripcion: "Hortalizas frescas de la finca" },
  { id: "frutas",   nombre: "Frutas",   descripcion: "Fruta de temporada" },
  { id: "lacteos",  nombre: "Lácteos",  descripcion: "Leche, queso y derivados" },
  { id: "otros",    nombre: "Otros",    descripcion: "Productos varios" }
];


// ── USUARIOS ─────────────────────────────────────────

async function crearUsuarioDB(uid, datos) {
  // MOO: HERENCIA — todo usuario nuevo se registra como Cliente;
  // la clase decide el valor del rol (ver roles.js).
  const usuario = new Cliente(datos);
  await db.collection("usuarios").doc(uid).set({
    ...usuario.aDocumento(),
    created_at: firebase.firestore.FieldValue.serverTimestamp()
  });
}


/** Todos los usuarios (solo el admin puede leerlos, lo exigen las reglas). */
async function listarUsuarios() {
  const snap = await db.collection("usuarios").get();
  return snap.docs
    .map(d => Usuario.desdeDocumento(d.id, d.data()))
    .filter(usuario => usuario !== null)
    .sort((a, b) => a.apellido.localeCompare(b.apellido));
}

/**
 * El admin da de alta a cualquier usuario (ej: un repartidor) SIN cerrar su sesión.
 * Truco: la cuenta se crea con una segunda "app" de Firebase, así la sesión
 * principal del admin no se toca (la guía antigua lo cerraba temporalmente).
 */
async function crearUsuarioPorAdmin({ nombre, apellido, correo, rol, password }) {
  const Clase = CLASES_POR_ROL[rol];
  if (!Clase) throw new Error("Rol no válido");
  const usuario = new Clase({ nombre, apellido, correo });   // HERENCIA: la clase fija el rol

  const appAlta = firebase.initializeApp(firebaseConfig, "alta-" + Date.now());
  try {
    const credencial = await appAlta.auth().createUserWithEmailAndPassword(correo, password);
    try {
      await db.collection("usuarios").doc(credencial.user.uid).set({
        ...usuario.aDocumento(),
        created_at: firebase.firestore.FieldValue.serverTimestamp()
      });
    } catch (error) {
      await credencial.user.delete();   // no dejar una cuenta "a medias" en Auth
      throw error;
    }
    return credencial.user.uid;
  } finally {
    await appAlta.auth().signOut().catch(() => {});
    await appAlta.delete();
  }
}

/** Cambia el rol de un usuario. El admin no puede quitarse su propio rol. */
async function cambiarRolUsuario(usuarioId, nuevoRol, adminId) {
  if (usuarioId === adminId) throw new Error("No puedes cambiar tu propio rol");
  if (!CLASES_POR_ROL[nuevoRol]) throw new Error("Rol no válido");
  await db.collection("usuarios").doc(usuarioId).update({ rol: nuevoRol });
}

/** Activa o desactiva una cuenta. El admin no puede desactivarse a sí mismo. */
async function cambiarEstadoUsuario(usuarioId, activo, adminId) {
  if (usuarioId === adminId) throw new Error("No puedes desactivar tu propia cuenta");
  await db.collection("usuarios").doc(usuarioId).update({ activo });
}


// ── PRODUCTOS ────────────────────────────────────────

async function listarProductos() {
  const snap = await db.collection("productos")
    .where("activo", "==", true).get();
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function obtenerProducto(id) {
  const doc = await db.collection("productos").doc(id).get();
  return doc.exists ? { id: doc.id, ...doc.data() } : null;
}


/**
 * Productos activos en TIEMPO REAL: si alguien compra, el stock del
 * catálogo se actualiza solo en todas las pantallas abiertas.
 * @returns {Function} función para dejar de escuchar
 */
function escucharProductos(alCambiar) {
  return db.collection("productos").where("activo", "==", true)
    .onSnapshot((snap) => {
      alCambiar(snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre)));
    });
}

/** Todos los productos (incluye inactivos) — para el panel admin. */
async function listarTodosLosProductos() {
  const snap = await db.collection("productos").get();
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

/** Crea un producto. Si trae stock inicial, lo deja registrado en la bitácora. */
async function crearProducto(datos, usuarioId) {
  const productoRef = db.collection("productos").doc();
  const stockInicial = datos.stock_actual || 0;
  const lote = db.batch();

  lote.set(productoRef, {
    nombre:       datos.nombre,
    precio:       redondear(datos.precio),
    unidad:       datos.unidad,
    descripcion:  datos.descripcion || "",
    imagen_url:   datos.imagen_url || null,
    emoji:        datos.emoji || EMOJI_PRODUCTO_POR_DEFECTO,
    categoria_id: datos.categoria_id || null,
    stock_actual: stockInicial,
    activo:       true,
    created_at:   firebase.firestore.FieldValue.serverTimestamp()
  });
  if (stockInicial > 0) {
    lote.set(db.collection("movimientos_stock").doc(),
      movimientoStock({ producto_id: productoRef.id, cantidad: stockInicial },
                      "entrada", "Stock inicial", usuarioId));
  }
  await lote.commit();
  return productoRef.id;
}

// Campos que SÍ se pueden editar a mano. El stock NO está aquí a propósito:
// solo cambia con ajustarStock() o con pedidos, así siempre queda en la bitácora.
const CAMPOS_EDITABLES_PRODUCTO =
  ["nombre", "precio", "unidad", "descripcion", "imagen_url", "emoji", "categoria_id", "activo"];

async function actualizarProducto(productoId, cambios) {
  const permitidos = soloCampos(cambios, CAMPOS_EDITABLES_PRODUCTO);
  if ("precio" in permitidos) permitidos.precio = redondear(permitidos.precio);
  await db.collection("productos").doc(productoId).update(permitidos);
}

/**
 * Suma o resta stock a mano (reposición, merma...) con transacción y bitácora.
 * @param {"entrada"|"salida"} tipo
 */
async function ajustarStock(productoId, tipo, cantidad, motivo, usuarioId) {
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    throw new Error("La cantidad debe ser un número entero mayor que 0");
  }

  await db.runTransaction(async (transaccion) => {
    const productoDoc = await transaccion.get(db.collection("productos").doc(productoId));
    if (!productoDoc.exists) throw new Error("El producto no existe");

    if (tipo === "entrada") devolverStock(transaccion, productoDoc, cantidad, motivo, usuarioId);
    else                    descontarStock(transaccion, productoDoc, cantidad, motivo, usuarioId);
  });
}


// ── ZONAS DE DELIVERY ────────────────────────────────

async function listarZonas() {
  const snap = await db.collection("zonas_delivery")
    .where("activo", "==", true).get();
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

/** Zonas de delivery (incluye inactivas) — para el panel admin. */
async function listarTodasLasZonas() {
  const snap = await db.collection("zonas_delivery").get();
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

async function crearZona({ nombre, tarifa }) {
  await db.collection("zonas_delivery").add({ nombre, tarifa: redondear(tarifa), activo: true });
}

const CAMPOS_EDITABLES_ZONA = ["nombre", "tarifa", "activo"];

/** Los pedidos ya hechos no cambian: guardan su propia copia de la tarifa. */
async function actualizarZona(zonaId, cambios) {
  const permitidos = soloCampos(cambios, CAMPOS_EDITABLES_ZONA);
  if ("tarifa" in permitidos) permitidos.tarifa = redondear(permitidos.tarifa);
  await db.collection("zonas_delivery").doc(zonaId).update(permitidos);
}


// ── CATEGORÍAS ───────────────────────────────────────

/** @param {boolean} soloActivas - false para ver también las desactivadas (panel admin). */
async function listarCategorias(soloActivas = true) {
  const snap = await db.collection("categorias").get();
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter(categoria => !soloActivas || categoria.activo)
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

async function crearCategoria({ nombre, descripcion }) {
  await db.collection("categorias").add({ nombre, descripcion: descripcion || "", activo: true });
}

const CAMPOS_EDITABLES_CATEGORIA = ["nombre", "descripcion", "activo"];

async function actualizarCategoria(categoriaId, cambios) {
  await db.collection("categorias").doc(categoriaId)
    .update(soloCampos(cambios, CAMPOS_EDITABLES_CATEGORIA));
}

/** Se queda solo con los campos permitidos (evita escribir cualquier cosa). */
function soloCampos(objeto, permitidos) {
  return Object.fromEntries(Object.entries(objeto).filter(([campo]) => permitidos.includes(campo)));
}


// ── CUENTAS DE PAGO (para transferencias) ────────────

const CAMPOS_CUENTA_PAGO =
  ["banco", "tipo_cuenta", "numero_cuenta", "titular", "identificacion", "instrucciones", "activo"];

/** @param {boolean} soloActivas - el cliente solo ve las activas y completas; el admin ve todas. */
async function listarCuentasPago(soloActivas = true) {
  const snap = await db.collection("cuentas_pago").get();
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter(cuenta => !soloActivas || (cuenta.activo && cuentaCompleta(cuenta)))
    .sort((a, b) => (a.banco || "").localeCompare(b.banco || ""));
}

/**
 * Evita cuentas repetidas. Se compara SIEMPRE dentro del mismo banco
 * (el mismo número en Produbanco y en Pichincha son cuentas distintas):
 *   1) mismo número de cuenta, o
 *   2) misma cédula/RUC con el mismo tipo de cuenta.
 * @returns {string|null} el motivo del rechazo, o null si no hay repetida
 */
function motivoCuentaDuplicada(cuentas, nueva, ignorarId = null) {
  const banco = claveBanco(nueva.banco);
  const delMismoBanco = cuentas.filter(c =>
    c.id !== ignorarId && claveBanco(c.banco) === banco);

  const mismoNumero = delMismoBanco.find(c => c.numero_cuenta === nueva.numero_cuenta);
  if (mismoNumero) {
    return `Ya existe una cuenta de ${mismoNumero.banco} con el número ${nueva.numero_cuenta}.`;
  }

  if (nueva.identificacion) {
    const mismaPersona = delMismoBanco.find(c =>
      c.identificacion === nueva.identificacion &&
      normalizarTexto(c.tipo_cuenta) === normalizarTexto(nueva.tipo_cuenta));
    if (mismaPersona) {
      return `Ya existe una cuenta ${mismaPersona.tipo_cuenta} de ${mismaPersona.banco} con la ` +
             `cédula/RUC ${nueva.identificacion} (termina en ${mismaPersona.numero_cuenta.slice(-4)}).`;
    }
  }
  return null;
}

/** Nombre del banco comparable: "Banco del Pacífico", "pacifico" y "BANCO PACIFICO" son el mismo. */
function claveBanco(nombre) {
  return normalizarTexto(nombre).replace(/^banco (de la |de los |del |de )?/, "");
}

// Campos que identifican una cuenta: si cambian, hay que volver a revisar duplicados
const CAMPOS_IDENTIFICADORES_CUENTA = ["banco", "tipo_cuenta", "numero_cuenta", "identificacion"];

async function crearCuentaPago(datos) {
  const repetida = motivoCuentaDuplicada(await listarCuentasPago(false), datos);
  if (repetida) throw new Error(repetida);

  await db.collection("cuentas_pago").add({
    ...soloCampos(datos, CAMPOS_CUENTA_PAGO),
    activo: true,
    created_at: firebase.firestore.FieldValue.serverTimestamp()
  });
}

async function actualizarCuentaPago(cuentaId, cambios) {
  const permitidos = soloCampos(cambios, CAMPOS_CUENTA_PAGO);

  if (CAMPOS_IDENTIFICADORES_CUENTA.some(campo => campo in permitidos)) {
    const todas = await listarCuentasPago(false);
    const actual = todas.find(c => c.id === cuentaId);
    const repetida = motivoCuentaDuplicada(todas, { ...actual, ...permitidos }, cuentaId);
    if (repetida) throw new Error(repetida);
  }
  await db.collection("cuentas_pago").doc(cuentaId).update(permitidos);
}

/** Los pedidos no se afectan: guardan una copia del banco al que se transfirió. */
async function eliminarCuentaPago(cuentaId) {
  await db.collection("cuentas_pago").doc(cuentaId).delete();
}

/** ¿La cuenta tiene lo mínimo para que alguien pueda transferir? */
function cuentaCompleta(cuenta) {
  return Boolean(cuenta && cuenta.banco && cuenta.numero_cuenta && cuenta.titular);
}


// ── DATOS INICIALES ──────────────────────────────────

/**
 * Se ejecuta UNA vez desde la consola del navegador, con sesión de admin.
 * Solo crea lo que NO existe: si lo vuelves a correr no pisa tus cambios.
 */
async function cargarDatosIniciales() {
  const lote = db.batch();
  const nuevas = [
    ...await sembrar(lote, "zonas_delivery", ZONAS_INICIALES,
                     ({ nombre, tarifa }) => ({ nombre, tarifa, activo: true })),
    ...await sembrar(lote, "categorias", CATEGORIAS_INICIALES,
                     ({ nombre, descripcion }) => ({ nombre, descripcion, activo: true }))
  ];
  if (nuevas.length) await lote.commit();
  console.log(nuevas.length
    ? `Cargado ✓ (${nuevas.length} nuevos): ${nuevas.join(", ")}`
    : "No había nada nuevo que cargar ✓");
}

/** Agrega al lote los documentos que aún no existen. Devuelve sus nombres. */
async function sembrar(lote, coleccion, items, aDocumento) {
  const creados = [];
  for (const item of items) {
    const ref = db.collection(coleccion).doc(item.id);
    if ((await ref.get()).exists) continue;
    lote.set(ref, aDocumento(item));
    creados.push(item.nombre);
  }
  return creados;
}


// ── PEDIDOS ──────────────────────────────────────────

/**
 * Crea un pedido Y descuenta el stock en UNA sola transacción.
 * Todo o nada: si falta stock de cualquier producto, no se guarda nada.
 * Además dos clientes comprando lo último a la vez no dejan stock negativo.
 *
 * Los precios se leen de Firestore (no del carrito del navegador) y se
 * "congelan" dentro del pedido → integridad histórica.
 *
 * @param {object} datosPedido - cliente_id, cliente_nombre, tipo, zona_id,
 *                               direccion_entrega, notas, forma_pago, comprobante_url
 * @param {Array}  items       - [{ producto_id, cantidad }]
 * @returns {Promise<string>}  id del pedido creado
 */
async function crearPedido(datosPedido, items) {
  const pedidoRef = db.collection("pedidos").doc();

  await db.runTransaction(async (transaccion) => {
    // 1) LECTURAS (en Firestore todas las lecturas van antes de escribir)
    const docsProductos = await Promise.all(items.map(i =>
      transaccion.get(db.collection("productos").doc(i.producto_id))));
    const tarifaEnvio = await leerTarifaEnvio(transaccion, datosPedido);

    // 2) Por cada producto: descontar stock y congelar el precio en el detalle
    const detalles = docsProductos.map((productoDoc, i) =>
      descontarStock(transaccion, productoDoc, items[i].cantidad,
                     "Pedido nuevo", datosPedido.cliente_id));

    const subtotal = redondear(detalles.reduce((suma, d) => suma + d.subtotal, 0));

    // 3) Guardar el pedido
    transaccion.set(pedidoRef, {
      ...datosPedido,
      estado:       "pendiente",
      subtotal,
      tarifa_envio: tarifaEnvio,
      total:        redondear(subtotal + tarifaEnvio),
      detalles,
      // Historial append-only — se agrega, nunca se borra
      historial: [{
        estado_nuevo: "pendiente",
        fecha: new Date().toISOString(),
        nota: "Pedido creado"
      }],
      created_at: firebase.firestore.FieldValue.serverTimestamp()
    });
  });

  return pedidoRef.id;
}

/** Tarifa de la zona elegida (0 si el pedido es de retiro). */
async function leerTarifaEnvio(transaccion, datosPedido) {
  if (datosPedido.tipo !== "delivery") return 0;
  const zonaDoc = await transaccion.get(
    db.collection("zonas_delivery").doc(datosPedido.zona_id));
  if (!zonaDoc.exists) throw new Error("La zona de entrega no existe");
  return zonaDoc.data().tarifa;
}

// ── STOCK (siempre DENTRO de una transacción) ────────
// Estas dos funciones son las únicas que mueven el stock por pedidos y
// cancelaciones: así toda salida/entrada queda en la bitácora movimientos_stock.

/**
 * Resta stock. Lanza error (y la transacción entera se cancela) si no alcanza.
 * @returns {object} el detalle del pedido, con el precio CONGELADO
 */
function descontarStock(transaccion, productoDoc, cantidad, motivo, usuarioId) {
  if (!productoDoc.exists || productoDoc.data().activo === false) {
    throw new Error("Un producto del carrito ya no está disponible");
  }
  const producto = productoDoc.data();
  const stockActual = producto.stock_actual || 0;
  if (stockActual < cantidad) {
    throw new Error(`Stock insuficiente de "${producto.nombre}" (quedan ${stockActual})`);
  }

  transaccion.update(productoDoc.ref, { stock_actual: stockActual - cantidad });
  const detalle = {
    producto_id:     productoDoc.id,
    nombre_producto: producto.nombre,      // nombre COPIADO, no referencia
    cantidad,
    precio_unitario: producto.precio,      // precio CONGELADO
    subtotal:        redondear(producto.precio * cantidad),
    unidad:          producto.unidad || "unidad"
  };
  transaccion.set(db.collection("movimientos_stock").doc(),
    movimientoStock(detalle, "salida", motivo, usuarioId));
  return detalle;
}

/** Suma stock (cancelaciones, reposiciones). Si el producto fue borrado, no hace nada. */
function devolverStock(transaccion, productoDoc, cantidad, motivo, usuarioId) {
  if (!productoDoc.exists) return;
  const stockActual = productoDoc.data().stock_actual || 0;

  transaccion.update(productoDoc.ref, { stock_actual: stockActual + cantidad });
  transaccion.set(db.collection("movimientos_stock").doc(),
    movimientoStock({ producto_id: productoDoc.id, cantidad }, "entrada", motivo, usuarioId));
}

/** Arma un registro de la bitácora movimientos_stock. */
function movimientoStock(detalle, tipo, motivo, usuarioId) {
  return {
    producto_id: detalle.producto_id,
    tipo,                       // "salida" | "entrada"
    cantidad:    detalle.cantidad,
    motivo,
    usuario_id:  usuarioId,
    created_at:  firebase.firestore.FieldValue.serverTimestamp()
  };
}

/**
 * Escucha en TIEMPO REAL los pedidos de un cliente.
 * Sin orderBy (así no exige índice): se ordena aquí con JavaScript.
 * @returns {Function} función para dejar de escuchar
 */
function escucharPedidosCliente(clienteId, alCambiar) {
  return db.collection("pedidos")
    .where("cliente_id", "==", clienteId)
    .onSnapshot((snap) => {
      const pedidos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      pedidos.sort((a, b) => milisegundos(b) - milisegundos(a));
      alCambiar(pedidos);
    });
}

function milisegundos(pedido) {
  // created_at es null un instante tras crear el pedido → se considera el más nuevo
  return pedido.created_at?.toMillis?.() ?? Date.now();
}

/**
 * Cambia el estado de un pedido respetando el patrón STATE.
 * Si el nuevo estado es "cancelado", devuelve el stock en la misma transacción.
 */
async function cambiarEstado(pedidoId, nuevoEstado, usuarioId, nota = "") {
  const pedidoRef = db.collection("pedidos").doc(pedidoId);

  await db.runTransaction(async (transaccion) => {
    const pedidoDoc = await transaccion.get(pedidoRef);
    if (!pedidoDoc.exists) throw new Error("El pedido no existe");
    const pedido = pedidoDoc.data();

    // MOO: PATRÓN STATE — valida contra el estado REAL guardado en la BD
    if (!puedeTransicionar(pedido.estado, nuevoEstado) ||
        !estadosSiguientes(pedido).includes(nuevoEstado)) {
      throw new Error(
        `No se puede cambiar de "${pedido.estado}" a "${nuevoEstado}"`);
    }
    if (nuevoEstado === "en_camino" && !pedido.repartidor_id) {
      throw new Error("Asigna un repartidor antes de enviar el pedido");
    }

    if (nuevoEstado === "cancelado") {
      // Lecturas antes de escrituras
      const docsProductos = await Promise.all(pedido.detalles.map(d =>
        transaccion.get(db.collection("productos").doc(d.producto_id))));
      pedido.detalles.forEach((detalle, i) =>
        devolverStock(transaccion, docsProductos[i], detalle.cantidad,
                      "Pedido cancelado", usuarioId));
    }

    transaccion.update(pedidoRef, {
      estado: nuevoEstado,
      historial: [
        ...(pedido.historial || []),
        { estado_nuevo: nuevoEstado, fecha: new Date().toISOString(), nota }
      ]
    });
  });
}

/**
 * Escucha en TIEMPO REAL todos los pedidos (panel admin).
 * Se ordena y filtra en JavaScript, así no hace falta crear índices.
 * @returns {Function} función para dejar de escuchar
 */
function escucharTodosLosPedidos(alCambiar) {
  return db.collection("pedidos").onSnapshot((snap) => {
    const pedidos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    pedidos.sort((a, b) => milisegundos(b) - milisegundos(a));
    alCambiar(pedidos);
  });
}


// ── REPARTIDORES ─────────────────────────────────────

async function listarRepartidores() {
  const snap = await db.collection("usuarios")
    .where("rol", "==", "repartidor")
    .where("activo", "==", true).get();
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

/** Asigna un repartidor a un pedido de delivery que aún no salió. */
async function asignarRepartidor(pedidoId, repartidor, usuarioId) {
  const pedidoRef = db.collection("pedidos").doc(pedidoId);

  await db.runTransaction(async (transaccion) => {
    const pedidoDoc = await transaccion.get(pedidoRef);
    if (!pedidoDoc.exists) throw new Error("El pedido no existe");
    const pedido = pedidoDoc.data();

    if (pedido.tipo !== "delivery") {
      throw new Error("Solo los pedidos de delivery llevan repartidor");
    }
    if (!["confirmado", "en_preparacion"].includes(pedido.estado)) {
      throw new Error("Confirma el pedido antes de asignar un repartidor");
    }

    const nombre = `${repartidor.nombre} ${repartidor.apellido}`;
    transaccion.update(pedidoRef, {
      repartidor_id:     repartidor.id,
      repartidor_nombre: nombre,
      historial: [
        ...(pedido.historial || []),
        { estado_nuevo: pedido.estado, fecha: new Date().toISOString(),
          nota: `Repartidor asignado: ${nombre}` }
      ]
    });
  });
}

/** Entregas asignadas a un repartidor, en tiempo real. */
function escucharEntregasRepartidor(repartidorId, alCambiar) {
  return db.collection("pedidos")
    .where("repartidor_id", "==", repartidorId)
    .onSnapshot((snap) => {
      const pedidos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      pedidos.sort((a, b) => milisegundos(b) - milisegundos(a));
      alCambiar(pedidos);
    });
}

/** El repartidor avisa cuántos minutos tarda; el cliente lo ve en su historial. */
async function notificarTiempoEstimado(pedidoId, minutos, repartidorId) {
  const pedidoRef = db.collection("pedidos").doc(pedidoId);

  await db.runTransaction(async (transaccion) => {
    const pedidoDoc = await transaccion.get(pedidoRef);
    if (!pedidoDoc.exists) throw new Error("El pedido no existe");
    const pedido = pedidoDoc.data();

    if (pedido.repartidor_id !== repartidorId) {
      throw new Error("Este pedido no está asignado a ti");
    }
    if (pedido.estado !== "en_camino") {
      throw new Error("Solo puedes dar el tiempo cuando el pedido va en camino");
    }
    transaccion.update(pedidoRef, {
      tiempo_estimado_min: minutos,
      historial: [
        ...(pedido.historial || []),
        { estado_nuevo: pedido.estado, fecha: new Date().toISOString(),
          nota: `Tiempo estimado: ${minutos} min` }
      ]
    });
  });
}

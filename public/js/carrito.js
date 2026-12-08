// ═══════════════════════════════════════════════════════
// carrito.js  —  Carrito de compras (guardado en localStorage)
//
// Forma de los datos: { "<productoId>": { nombre, precio, cantidad } }
// OJO: el carrito es solo una comodidad del navegador. El precio y el
// stock REALES se vuelven a leer de Firestore al confirmar el pedido.
// ═══════════════════════════════════════════════════════

const CLAVE_CARRITO = "carrito";

function leerCarrito() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_CARRITO)) || {};
  } catch (error) {
    return {};
  }
}

function guardarCarrito(carrito) {
  localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito));
  actualizarContadorCarrito();
}

function vaciarCarrito() {
  localStorage.removeItem(CLAVE_CARRITO);
  actualizarContadorCarrito();
}

/**
 * Agrega unidades de un producto sin pasarse del stock.
 * @returns {boolean} true si se agregó, false si no alcanza el stock.
 */
function agregarProductoAlCarrito(producto, cantidad = 1) {
  const carrito = leerCarrito();
  const yaEnCarrito = carrito[producto.id]?.cantidad || 0;
  const stock = producto.stock_actual ?? 0;

  if (yaEnCarrito + cantidad > stock) return false;

  carrito[producto.id] = {
    nombre:   producto.nombre,
    precio:   producto.precio,
    cantidad: yaEnCarrito + cantidad
  };
  guardarCarrito(carrito);
  return true;
}

/** Devuelve el carrito como lista: [{ producto_id, nombre, precio, cantidad }] */
function listarItemsCarrito() {
  return Object.entries(leerCarrito())
    .map(([id, item]) => ({ producto_id: id, ...item }));
}

function calcularSubtotal(items) {
  return redondear(items.reduce((suma, i) => suma + i.precio * i.cantidad, 0));
}

function contarUnidadesCarrito() {
  return listarItemsCarrito().reduce((suma, i) => suma + i.cantidad, 0);
}

/** Pinta el numerito del navbar (<span id="carrito-contador">). */
function actualizarContadorCarrito() {
  const el = document.getElementById("carrito-contador");
  if (!el) return;
  const total = contarUnidadesCarrito();
  el.textContent = total;
  el.classList.toggle("d-none", total === 0);
}

document.addEventListener("DOMContentLoaded", actualizarContadorCarrito);

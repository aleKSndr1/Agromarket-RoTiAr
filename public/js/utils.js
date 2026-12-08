// ═══════════════════════════════════════════════════════
// utils.js  —  Funciones pequeñas reutilizables
// ═══════════════════════════════════════════════════════

/** Redondea a 2 decimales (dinero). Evita errores como 0.1 + 0.2. */
function redondear(numero) {
  return Math.round((Number(numero) || 0) * 100) / 100;
}

/** Convierte texto en HTML seguro (evita que un nombre con <script> se ejecute). */
function escaparHtml(texto) {
  const div = document.createElement("div");
  div.textContent = texto ?? "";
  return div.innerHTML;
}

/** Solo acepta enlaces https (para mostrar el comprobante sin riesgos). */
function esUrlSegura(url) {
  return typeof url === "string" && url.startsWith("https://");
}

/** Abre / cierra un modal de Bootstrap por su id. */
function abrirModal(id) {
  bootstrap.Modal.getOrCreateInstance(document.getElementById(id)).show();
}

function cerrarModal(id) {
  bootstrap.Modal.getOrCreateInstance(document.getElementById(id)).hide();
}


// ── Imagen / emoji de los productos ──────────────────
const EMOJI_PRODUCTO_POR_DEFECTO = "🍃";
const EMOJIS_PRODUCTO = [
  "🍃", "🌱", "🥬", "🥦", "🥕", "🍅", "🥔", "🌽", "🧅", "🥒", "🌶️", "🍆",
  "🍎", "🍌", "🍊", "🍋", "🍇", "🍓", "🥭", "🍍", "🥛", "🧀", "🥚", "🍞", "🌾", "🍯"
];
const MAX_BYTES_IMAGEN = 5 * 1024 * 1024;   // 5 MB

/** Devuelve un mensaje de error si el archivo no sirve como foto, o null si está bien. */
function validarImagen(archivo) {
  if (!archivo.type.startsWith("image/")) return "El archivo debe ser una imagen (JPG, PNG, WEBP...)";
  if (archivo.size > MAX_BYTES_IMAGEN) return "La imagen pesa más de 5 MB. Elige una más liviana.";
  return null;
}

/** Pide a Cloudinary una versión recortada y liviana (carga más rápido). */
function urlMiniatura(url, ancho, alto) {
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) return url;
  return url.replace("/upload/", `/upload/c_fill,w_${ancho},h_${alto},q_auto,f_auto/`);
}

/** Tarjeta del catálogo: la foto si tiene; si no, su emoji (por defecto una hojita). */
function htmlVisualProducto(producto) {
  if (esUrlSegura(producto.imagen_url)) {
    return `<img src="${escaparHtml(urlMiniatura(producto.imagen_url, 400, 300))}"
                 class="card-img-top producto-img" alt="${escaparHtml(producto.nombre)}" loading="lazy">`;
  }
  const emoji = escaparHtml(producto.emoji || EMOJI_PRODUCTO_POR_DEFECTO);
  return `<div class="producto-img bg-light d-flex align-items-center justify-content-center"
               style="font-size:3.5rem">${emoji}</div>`;
}

/** Versión pequeña (48 px) para las tablas del panel admin. */
function htmlMiniaturaProducto(producto) {
  const caja = `class="rounded bg-light d-flex align-items-center justify-content-center flex-shrink-0 overflow-hidden"
                style="width:48px;height:48px"`;
  if (esUrlSegura(producto.imagen_url)) {
    return `<div ${caja}><img src="${escaparHtml(urlMiniatura(producto.imagen_url, 96, 96))}"
              width="48" height="48" style="object-fit:cover" alt=""></div>`;
  }
  return `<div ${caja}><span class="fs-3">${escaparHtml(producto.emoji || EMOJI_PRODUCTO_POR_DEFECTO)}</span></div>`;
}

/** Copia un texto al portapapeles y avisa con un mensaje. */
async function copiarTexto(texto, mensaje = "Copiado ✓") {
  try {
    await navigator.clipboard.writeText(texto);
    mostrarToast(mensaje);
  } catch (error) {
    mostrarToast("No se pudo copiar; selecciónalo a mano", "warning");
  }
}

/** Texto comparable: sin tildes, mayúsculas ni espacios de más ("Banco  PICHÍNCHA" = "banco pichincha"). */
function normalizarTexto(texto) {
  return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/\s+/g, " ").trim();
}

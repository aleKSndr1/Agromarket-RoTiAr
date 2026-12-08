// ═══════════════════════════════════════════════════════
// navbar.js  —  Barra de navegación compartida (clean code: sin copiar y pegar)
//
// Uso en cada página:  <div id="navbar" data-tipo="admin"></div>   (o "cliente")
// y cargar este script al final del <body>.
// ═══════════════════════════════════════════════════════

const ENLACES_ADMIN = [
  { texto: "Dashboard",  ruta: "/admin/dashboard.html",  clave: "dashboard" },
  { texto: "Productos",  ruta: "/admin/productos.html",  clave: "productos" },
  { texto: "Categorías", ruta: "/admin/categorias.html", clave: "categorias" },
  { texto: "Zonas",      ruta: "/admin/zonas.html",      clave: "zonas" },
  { texto: "Pagos",      ruta: "/admin/pagos.html",      clave: "pagos" },
  { texto: "Pedidos",    ruta: "/admin/pedidos.html",    clave: "pedidos" },
  { texto: "Usuarios",   ruta: "/admin/usuarios.html",   clave: "usuarios" },
  { texto: "Ver sitio",  ruta: "/catalogo.html",         clave: null }
];

function claseEnlace(clave) {
  const activo = clave && window.location.pathname.includes(clave);
  return "nav-link text-white" + (activo ? " fw-bold border-bottom border-2" : "");
}

function navbarAdmin() {
  return `<nav class="navbar navbar-dark" style="background-color:#1B5E20">
    <div class="container-fluid">
      <a class="navbar-brand fw-bold" href="/admin/dashboard.html">⚙️ Admin — Agro Market</a>
      <div class="navbar-nav flex-row flex-wrap gap-3">
        ${ENLACES_ADMIN.map(e => `<a class="${claseEnlace(e.clave)}" href="${e.ruta}">${e.texto}</a>`).join("")}
        <a class="nav-link text-white" href="#" onclick="cerrarSesion()">Salir</a>
      </div>
    </div>
  </nav>`;
}

function navbarCliente() {
  return `<nav class="navbar navbar-expand-lg navbar-dark" style="background-color:#1B5E20">
    <div class="container">
      <a class="navbar-brand fw-bold" href="/catalogo.html">🌱 Agro Market ULEAM</a>
      <div class="navbar-nav ms-auto flex-row gap-3">
        <a class="${claseEnlace("carrito")}" href="/carrito.html">
          <i class="bi bi-cart3"></i> Carrito
          <span id="carrito-contador" class="badge bg-warning text-dark d-none">0</span></a>
        <a class="${claseEnlace("mis-pedidos")}" href="/mis-pedidos.html">
          <i class="bi bi-bag-check"></i> Mis Pedidos</a>
        <span class="nav-link text-white">
          <i class="bi bi-person-circle"></i> <span id="usuario-nombre"></span></span>
        <a class="nav-link text-white" href="#" onclick="cerrarSesion()">
          <i class="bi bi-box-arrow-right"></i> Salir</a>
      </div>
    </div>
  </nav>`;
}

function renderNavbar() {
  const contenedor = document.getElementById("navbar");
  if (!contenedor) return;
  contenedor.innerHTML = contenedor.dataset.tipo === "admin" ? navbarAdmin() : navbarCliente();
}

renderNavbar();

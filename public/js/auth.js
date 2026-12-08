// ═══════════════════════════════════════════════════════
// auth.js  —  Autenticación y protección de páginas
//
// ── MOO: POLIMORFISMO ────────────────────────────────
// La función protegerPagina() se llama igual en todas
// las páginas, pero actúa diferente según el ROL del
// usuario. Eso es polimorfismo: mismo nombre, distinto
// comportamiento según el objeto (rol) que lo invoca.
// ═══════════════════════════════════════════════════════

// Obtener el usuario desde Firestore como OBJETO de su clase
// (Cliente, Administrador o Repartidor — ver roles.js).
async function obtenerUsuario(uid) {
  const doc = await db.collection("usuarios").doc(uid).get();
  return doc.exists ? Usuario.desdeDocumento(doc.id, doc.data()) : null;
}

// Proteger páginas según rol
// Uso: protegerPagina(["cliente"])         → solo clientes
//      protegerPagina(["administrador"])   → solo admin
//      protegerPagina(["cliente","administrador"]) → ambos
function protegerPagina(rolesPermitidos = []) {
  auth.onAuthStateChanged(async (user) => {
    if (!user) {
      window.location.href = "/login.html";
      return;
    }
    if (rolesPermitidos.length > 0) {
      const datos = await obtenerUsuario(user.uid);
      if (!datos) {            // cuenta sin perfil en Firestore → no dejar en bucle
        cerrarSesion();
        return;
      }
      if (!datos.activo) {     // cuenta desactivada por el administrador
        sessionStorage.setItem("aviso_login", "Tu cuenta está desactivada. Habla con el administrador.");
        cerrarSesion();
        return;
      }
      if (!datos.puedeAcceder(rolesPermitidos)) {
        // POLIMORFISMO: cada tipo de usuario sabe cuál es SU página de inicio
        window.location.href = datos.rutaInicial();
        return;
      }
    }
    // Si pasó la verificación, iniciar la página
    if (typeof iniciarPagina === "function") iniciarPagina();
  });
}

// Cerrar sesión
function cerrarSesion() {
  auth.signOut().then(() => window.location.href = "/login.html");
}

// ── MOO: ATAJO OCULTO (Ctrl+Shift+A) ────────────────
// El panel admin no tiene enlace visible.
// Solo funciona si el usuario tiene rol "administrador".
document.addEventListener("keydown", async (e) => {
  if (e.ctrlKey && e.shiftKey && e.key === "A") {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;
    const datos = await obtenerUsuario(user.uid);
    if (datos && datos.tienePermiso("acceder_panel_admin")) {
      window.location.href = "/admin/dashboard.html";
    }
  }
});

// Mostrar nombre en el navbar
async function cargarNavbar() {
  const user = auth.currentUser;
  if (!user) return;
  const datos = await obtenerUsuario(user.uid);
  const el = document.getElementById("usuario-nombre");
  if (el && datos) el.textContent = datos.nombre;
}

// Notificación flotante
function mostrarToast(mensaje, tipo = "success") {
  const colores = { success:"bg-success", danger:"bg-danger", warning:"bg-warning text-dark" };
  const toast = document.createElement("div");
  toast.className = `toast align-items-center text-white ${colores[tipo]||"bg-success"} border-0 show`;
  toast.innerHTML = `<div class="d-flex">
    <div class="toast-body">${mensaje}</div>
    <button class="btn-close btn-close-white me-2 m-auto"
            onclick="this.closest('.toast').remove()"></button>
  </div>`;
  let c = document.querySelector(".toast-container");
  if (!c) { c = document.createElement("div"); c.className="toast-container"; document.body.appendChild(c); }
  c.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

// Formatear precio
const fmt = (n) => "$" + parseFloat(n||0).toFixed(2);

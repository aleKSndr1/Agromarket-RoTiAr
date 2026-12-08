// ═══════════════════════════════════════════════════════
// metricas.js  —  Cálculo de las métricas del dashboard
// Funciones puras: reciben datos y devuelven números (fáciles de probar).
// ═══════════════════════════════════════════════════════

const UMBRAL_STOCK_BAJO = 5;
const ESTADOS_EN_CURSO = ["confirmado", "en_preparacion", "en_camino", "listo_para_retirar"];

function esHoy(fecha) {
  const hoy = new Date();
  return fecha.getFullYear() === hoy.getFullYear()
      && fecha.getMonth()    === hoy.getMonth()
      && fecha.getDate()     === hoy.getDate();
}

/** Fecha en que el pedido pasó a "entregado" (la lee del historial). */
function fechaDeEntrega(pedido) {
  const registro = (pedido.historial || []).find(h => h.estado_nuevo === "entregado");
  return registro ? new Date(registro.fecha) : null;
}

function calcularMetricas(pedidos, productos) {
  const porEstado = Object.fromEntries(
    Object.keys(TRANSICIONES_VALIDAS).map(estado => [estado, 0]));
  const unidadesPorProducto = {};
  let entregadosHoy = 0, ventasHoy = 0, ventasTotales = 0;

  pedidos.forEach((pedido) => {
    porEstado[pedido.estado] = (porEstado[pedido.estado] || 0) + 1;
    if (pedido.estado === "cancelado") return;        // lo cancelado no cuenta como venta

    (pedido.detalles || []).forEach((d) => {
      unidadesPorProducto[d.nombre_producto] =
        (unidadesPorProducto[d.nombre_producto] || 0) + d.cantidad;
    });

    if (pedido.estado === "entregado") {
      ventasTotales += pedido.total || 0;
      const fecha = fechaDeEntrega(pedido);
      if (fecha && esHoy(fecha)) {
        entregadosHoy++;
        ventasHoy += pedido.total || 0;
      }
    }
  });

  const activos = productos.filter(p => p.activo);
  const stockDe = (p) => p.stock_actual || 0;

  return {
    pendientes:       porEstado.pendiente,
    enCurso:          ESTADOS_EN_CURSO.reduce((suma, e) => suma + porEstado[e], 0),
    entregadosHoy,
    ventasHoy:        redondear(ventasHoy),
    ventasTotales:    redondear(ventasTotales),
    porEstado,
    masPedidos:       Object.entries(unidadesPorProducto).sort((a, b) => b[1] - a[1]).slice(0, 5),
    productosActivos: activos.length,
    sinStock:         activos.filter(p => stockDe(p) <= 0).length,
    stockBajo:        activos.filter(p => stockDe(p) > 0 && stockDe(p) <= UMBRAL_STOCK_BAJO)
  };
}

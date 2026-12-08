// ═══════════════════════════════════════════════════════
// bancos.js  —  Bancos del sistema financiero de Ecuador
//
// Fuente: clasificación de la Superintendencia de Bancos / Asobanca
// (4 grandes, 9 medianos y 10 pequeños = 23 bancos privados en 2026;
// se excluyó Banco Finca/Amibank, liquidado) más BanEcuador, el banco
// público que recibe depósitos del público.
//
// ¿Falta uno (o es una cooperativa)? El selector tiene la opción
// "Otra entidad": escribe su nombre. Para agregarlo a la lista fija,
// solo añádelo en el grupo que corresponda.
// ═══════════════════════════════════════════════════════

const BANCOS_ECUADOR = [
  { grupo: "Bancos privados grandes", bancos: [
    "Banco Pichincha", "Banco del Pacífico", "Banco de Guayaquil", "Produbanco"
  ]},
  { grupo: "Bancos privados medianos", bancos: [
    "Banco Internacional", "Banco Bolivariano", "Banco del Austro", "Banco Diners Club",
    "Banco General Rumiñahui", "Banco de Machala", "Banco Solidario", "Citibank", "Banco de Loja"
  ]},
  { grupo: "Bancos privados pequeños", bancos: [
    "Banco ProCredit", "Banco Amazonas", "Banco Desarrollo de los Pueblos", "Banco Coopnacional",
    "Banco D-Miro", "Banco VisionFund Ecuador", "Banco Comercial de Manabí", "Banco del Litoral",
    "Banco Delbank", "Banco Capital"
  ]},
  { grupo: "Banco público", bancos: ["BanEcuador"] }
];

const OPCION_OTRA_ENTIDAD = "__otra__";

/** Todos los nombres de la lista fija, en un solo arreglo. */
function todosLosBancos() {
  return BANCOS_ECUADOR.flatMap(grupo => grupo.bancos);
}

// ═══════════════════════════════════════════════════════
// cloudinary.js  —  Subida de imágenes (comprobantes / fotos)
//
// Firebase Storage ahora exige plan de pago, por eso usamos Cloudinary
// (gratis, sin tarjeta). Solo se guarda la URL en Firestore.
//
// CONFIGURAR: completa estos dos valores con los de tu cuenta Cloudinary.
//   cloudName    → Dashboard de Cloudinary (arriba a la izquierda)
//   uploadPreset → Settings → Upload → Upload presets → modo "Unsigned"
// ═══════════════════════════════════════════════════════

const CLOUDINARY = {
  cloudName:    "p7xab29b",   // ej: "p7xab29b"
  uploadPreset: "agromarket_unsigned"    // ej: "agromarket_unsigned"
};

/**
 * Sube una imagen a Cloudinary y devuelve su URL pública.
 * @param {File}   archivo - El archivo elegido en <input type="file">.
 * @param {string} carpeta - Carpeta lógica: "comprobantes", "productos"...
 */
async function subirImagen(archivo, carpeta) {
  if (!CLOUDINARY.cloudName || !CLOUDINARY.uploadPreset) {
    throw new Error("Cloudinary no está configurado (revisa js/cloudinary.js)");
  }

  const formulario = new FormData();
  formulario.append("file", archivo);
  formulario.append("upload_preset", CLOUDINARY.uploadPreset);
  formulario.append("folder", carpeta);

  const respuesta = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY.cloudName}/image/upload`,
    { method: "POST", body: formulario }
  );
  if (!respuesta.ok) throw new Error("No se pudo subir la imagen");

  const datos = await respuesta.json();
  return datos.secure_url;
}

// Reglas para las imagenes de facturas que llegan a /api/facturas (analisis)
// y a /api/facturas/subir (guardado en el bucket).
//
// Se revisan en el servidor antes de leer los bytes: una imagen enorme gasta
// memoria del contenedor y tokens de Vertex, y un formato raro (HEIC, PDF, gif)
// no lo leen bien ni Vision ni Gemini. En el navegador el input ya pide solo
// estos formatos, pero esa restriccion se puede saltar, asi que la que cuenta
// es esta.

export const TAMANO_MAXIMO_FACTURA = 5 * 1024 * 1024 // 5 MB

export const MENSAJE_IMAGEN_GRANDE = 'La imagen pesa más de 5 MB: toma la foto con menor resolución o recórtala'

export const TIPOS_FACTURA_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp'] as const

/**
 * Devuelve el mensaje de error para el usuario si la imagen no sirve, o null
 * si se puede procesar. La ruta responde ese mensaje con HTTP 400.
 */
export function validarImagenFactura(imagen: unknown): string | null {
  if (!(imagen instanceof File) || imagen.size === 0) {
    return 'No se recibió ninguna imagen'
  }
  if (!(TIPOS_FACTURA_PERMITIDOS as readonly string[]).includes(imagen.type)) {
    return 'Formato no soportado: sube la factura en JPG, PNG o WebP'
  }
  if (imagen.size > TAMANO_MAXIMO_FACTURA) {
    return MENSAJE_IMAGEN_GRANDE
  }
  return null
}

// margen para los demas campos del formulario y los separadores multipart
const MARGEN_FORMULARIO = 512 * 1024

/**
 * Revisa el tamaño de la peticion por su Content-Length, sin leer el cuerpo.
 *
 * Hace falta porque con un archivo muy grande req.formData() ni siquiera
 * llega a ejecutarse bien: Next.js corta el cuerpo de las peticiones que pasan
 * por el middleware (10 MB por defecto) y el parseo falla con un error
 * generico. Asi el usuario recibe el mismo mensaje de "pesa mas de 5 MB".
 */
export function peticionDemasiadoGrande(req: Request): boolean {
  const largo = Number(req.headers.get('content-length'))
  return Number.isFinite(largo) && largo > TAMANO_MAXIMO_FACTURA + MARGEN_FORMULARIO
}

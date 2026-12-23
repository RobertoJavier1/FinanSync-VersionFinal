export const ERROR_CONEXION = 'No se pudo conectar. Revisa tu internet e intenta de nuevo.'

// fetch a una ruta de la app cuando el error se le muestra al usuario: si no
// hay conexion, fetch lanza uno tecnico en ingles ("Failed to fetch") y aqui se
// cambia por un mensaje claro. las respuestas con error las revisa quien llama
export async function pedir(ruta: string, opciones?: RequestInit): Promise<Response> {
  try {
    return await fetch(ruta, opciones)
  } catch (causa) {
    throw new Error(ERROR_CONEXION, { cause: causa })
  }
}

// Validación y "huella" de las Perspectivas IA, separadas de la ruta para poder
// probarlas sin Vertex ni Supabase.
import { createHash } from 'crypto'

export const TIPOS_PERSPECTIVA = ['alerta', 'positivo', 'sugerencia'] as const

export interface Perspectiva {
  titulo: string
  descripcion: string
  tipo: (typeof TIPOS_PERSPECTIVA)[number]
  ahorro?: number
}

// el modelo no siempre respeta el formato pedido: se aceptan solo las
// perspectivas con titulo, descripcion y un tipo valido, y "ahorro" solo si es
// un numero positivo. Tambien sirve para leer lo guardado en la base
export function validarPerspectivas(valor: unknown): Perspectiva[] | null {
  const lista = Array.isArray(valor) ? valor : (valor as { perspectivas?: unknown } | null)?.perspectivas
  if (!Array.isArray(lista)) return null

  const validas: Perspectiva[] = []
  for (const item of lista) {
    const p = item as Partial<Record<keyof Perspectiva, unknown>> | null
    if (
      !p ||
      typeof p.titulo !== 'string' || !p.titulo.trim() ||
      typeof p.descripcion !== 'string' || !p.descripcion.trim() ||
      !TIPOS_PERSPECTIVA.includes(p.tipo as Perspectiva['tipo'])
    ) continue

    validas.push({
      titulo: p.titulo,
      descripcion: p.descripcion,
      tipo: p.tipo as Perspectiva['tipo'],
      ...(typeof p.ahorro === 'number' && Number.isFinite(p.ahorro) && p.ahorro > 0 ? { ahorro: p.ahorro } : {}),
    })
  }
  return validas.length > 0 ? validas : null
}

export interface DatosPerspectivas {
  ingresos: number
  gastos: number
  categorias: string[]
  presupuestos: unknown[]
  metas: unknown[]
  moneda: string
}

// Hash de los datos con que se pide el analisis. Si es igual al del ultimo
// analisis guardado, los datos no cambiaron y se puede devolver ese en vez de
// llamar otra vez a Vertex. Las claves van siempre en el mismo orden para que
// los mismos datos den siempre el mismo hash
export function huellaPerspectivas(d: DatosPerspectivas): string {
  const ordenado = [d.ingresos, d.gastos, d.categorias, d.presupuestos, d.metas, d.moneda]
  return createHash('sha256').update(JSON.stringify(ordenado)).digest('hex')
}

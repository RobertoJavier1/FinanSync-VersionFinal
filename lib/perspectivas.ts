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

// redondea todos los numeros a 2 decimales, recorriendo listas y objetos. Las
// sumas de montos convertidos pueden variar en el ultimo decimal segun el orden
// en que se sumaron, y eso no debe contar como "datos distintos"
function redondear(valor: unknown): unknown {
  if (typeof valor === 'number') return Math.round(valor * 100) / 100
  if (Array.isArray(valor)) return valor.map(redondear)
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(
      Object.keys(valor).sort().map((k) => [k, redondear((valor as Record<string, unknown>)[k])]),
    )
  }
  return valor
}

// ordena una lista de objetos por un campo de texto, para que el orden en que
// llegan de la base no cambie la huella
function ordenarPor(lista: unknown[], campo: string): unknown[] {
  const texto = (x: unknown) => String((x as Record<string, unknown> | null)?.[campo] ?? '')
  return [...lista].sort((a, b) => texto(a).localeCompare(texto(b)))
}

// Hash de los datos con que se pide el analisis. Si es igual al del ultimo
// analisis guardado, los datos no cambiaron y se puede devolver ese en vez de
// llamar otra vez a Vertex. Los mismos datos dan siempre el mismo hash aunque
// lleguen en otro orden (categorias, presupuestos y metas se ordenan, y las
// claves de cada objeto tambien) o con otra diferencia de redondeo
export function huellaPerspectivas(d: DatosPerspectivas): string {
  const normalizado = redondear([
    d.ingresos,
    d.gastos,
    [...d.categorias].sort(),
    ordenarPor(d.presupuestos, 'categoria'),
    ordenarPor(d.metas, 'nombre'),
    d.moneda,
  ])
  return createHash('sha256').update(JSON.stringify(normalizado)).digest('hex')
}

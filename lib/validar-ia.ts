// Validación de lo que el navegador manda a /api/chat y /api/perspectivas.
//
// Las dos rutas gastan cuota de Vertex AI, así que no se confía en el cuerpo:
// se revisan los tipos, se limita el tamaño de cada lista y de cada texto, y si
// algo no cumple la ruta responde 400 antes de gastar cupo. Además, los textos
// que escribe el usuario (nombres de categorías, presupuestos y metas, su
// nombre) se limpian aquí para meterlos al prompt como datos.
//
// Funciones puras, sin dependencias de servidor: PanelChat usa LIMITES_IA en
// el navegador para no mandar más de lo que la ruta acepta.

export const LIMITES_IA = {
  /** mensajes del historial que se mandan al chat */
  mensajes: 20,
  /** caracteres de un mensaje que escribe el usuario */
  caracteresUsuario: 2000,
  /** caracteres de una respuesta del asistente que vuelve en el historial */
  caracteresAsistente: 8000,
  /** elementos de cada lista (categorías, presupuestos, metas) */
  elementos: 100,
  /** caracteres de un nombre (categoría, meta, usuario) dentro del prompt */
  nombre: 80,
  /** tamaño máximo del cuerpo de la petición, en bytes */
  cuerpoBytes: 200_000,
} as const

// un monto o porcentaje mas alto que esto no es real y solo sirve para inflar el prompt
const NUMERO_MAXIMO = 1e13

export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: string }

const falla = (error: string): { ok: false; error: string } => ({ ok: false, error })

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function esNumero(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= NUMERO_MAXIMO
}

/**
 * Deja un nombre listo para ir dentro del prompt: sin saltos de línea ni otros
 * caracteres de control (con ellos un nombre podría parecer una sección nueva
 * del prompt), con los espacios juntos y recortado a `max` caracteres.
 */
export function limpiarTexto(texto: string, max: number = LIMITES_IA.nombre): string {
  return Array.from(
    texto
      .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  )
    .slice(0, max)
    .join('')
}

// la moneda es un código ISO de tres letras (GTQ, USD...). Se usa como texto
// dentro del prompt, así que no se acepta otra cosa
function esMoneda(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Z]{3}$/.test(v)
}

function validarLista<T>(
  valor: unknown,
  campo: string,
  validarElemento: (item: unknown) => T | null,
): Resultado<T[]> {
  if (!Array.isArray(valor)) return falla(`${campo} debe ser una lista`)
  if (valor.length > LIMITES_IA.elementos) {
    return falla(`${campo} no puede tener más de ${LIMITES_IA.elementos} elementos`)
  }
  const salida: T[] = []
  for (const item of valor) {
    const v = validarElemento(item)
    if (v === null) return falla(`${campo} tiene un elemento con formato inválido`)
    salida.push(v)
  }
  return { ok: true, valor: salida }
}

// ---- piezas comunes ---------------------------------------------------------

export interface PresupuestoIA {
  categoria: string
  limite: number
  gastado: number
  porcentaje: number
}

function presupuestoIA(item: unknown): PresupuestoIA | null {
  if (!esObjeto(item) || typeof item.categoria !== 'string') return null
  if (!esNumero(item.limite) || !esNumero(item.gastado) || !esNumero(item.porcentaje)) return null
  return {
    categoria: limpiarTexto(item.categoria),
    limite: item.limite,
    gastado: item.gastado,
    porcentaje: item.porcentaje,
  }
}

export interface MetaIA {
  nombre: string
  objetivo: number
  actual: number
  porcentaje: number
  diasRestantes: number
}

function metaIA(item: unknown): MetaIA | null {
  if (!esObjeto(item) || typeof item.nombre !== 'string') return null
  if (
    !esNumero(item.objetivo) || !esNumero(item.actual) ||
    !esNumero(item.porcentaje) || !esNumero(item.diasRestantes)
  ) return null
  return {
    nombre: limpiarTexto(item.nombre),
    objetivo: item.objetivo,
    actual: item.actual,
    porcentaje: item.porcentaje,
    diasRestantes: item.diasRestantes,
  }
}

// ---- /api/perspectivas -------------------------------------------------------

export interface MetaPerspectivas extends MetaIA {
  completada: boolean
}

export interface CuerpoPerspectivas {
  ingresos: number
  gastos: number
  categorias: string[]
  presupuestos: PresupuestoIA[]
  metas: MetaPerspectivas[]
  moneda: string
  forzar: boolean
}

/**
 * Valida el cuerpo que manda PanelPerspectivas. Devuelve los datos con los
 * mismos campos que manda el panel (así la huella del análisis guardado no
 * cambia) y los nombres ya limpios.
 */
export function validarCuerpoPerspectivas(cuerpo: unknown): Resultado<CuerpoPerspectivas> {
  if (!esObjeto(cuerpo)) return falla('El cuerpo debe ser un objeto')
  if (!esNumero(cuerpo.ingresos)) return falla('ingresos debe ser un número')
  if (!esNumero(cuerpo.gastos)) return falla('gastos debe ser un número')
  if (!esMoneda(cuerpo.moneda)) return falla('moneda debe ser un código de tres letras')
  if (cuerpo.forzar !== undefined && typeof cuerpo.forzar !== 'boolean') {
    return falla('forzar debe ser true o false')
  }

  const categorias = validarLista(cuerpo.categorias, 'categorias', (c) =>
    typeof c === 'string' ? limpiarTexto(c) : null)
  if (!categorias.ok) return categorias

  const presupuestos = validarLista(cuerpo.presupuestos, 'presupuestos', presupuestoIA)
  if (!presupuestos.ok) return presupuestos

  const metas = validarLista(cuerpo.metas, 'metas', (item): MetaPerspectivas | null => {
    const meta = metaIA(item)
    if (!meta || !esObjeto(item) || typeof item.completada !== 'boolean') return null
    return { ...meta, completada: item.completada }
  })
  if (!metas.ok) return metas

  return {
    ok: true,
    valor: {
      ingresos: cuerpo.ingresos,
      gastos: cuerpo.gastos,
      categorias: categorias.valor,
      presupuestos: presupuestos.valor,
      metas: metas.valor,
      moneda: cuerpo.moneda,
      forzar: cuerpo.forzar === true,
    },
  }
}

// ---- /api/chat --------------------------------------------------------------

export interface MensajeChat {
  role: 'user' | 'assistant'
  content: string
}

export interface ContextoChat {
  nombre: string
  mes: string
  moneda: string
  ingresosMes: number
  gastosMes: number
  categorias: { nombre: string; monto: number }[]
  presupuestos: PresupuestoIA[]
  metas: MetaIA[]
}

function validarContexto(valor: unknown): Resultado<ContextoChat | null> {
  if (valor === null || valor === undefined) return { ok: true, valor: null }
  if (!esObjeto(valor)) return falla('contexto debe ser un objeto')
  if (typeof valor.nombre !== 'string') return falla('contexto.nombre debe ser texto')
  if (typeof valor.mes !== 'string') return falla('contexto.mes debe ser texto')
  if (!esMoneda(valor.moneda)) return falla('contexto.moneda debe ser un código de tres letras')
  if (!esNumero(valor.ingresosMes) || !esNumero(valor.gastosMes)) {
    return falla('contexto.ingresosMes y contexto.gastosMes deben ser números')
  }

  const categorias = validarLista(valor.categorias, 'contexto.categorias', (c) =>
    esObjeto(c) && typeof c.nombre === 'string' && esNumero(c.monto)
      ? { nombre: limpiarTexto(c.nombre), monto: c.monto }
      : null)
  if (!categorias.ok) return categorias

  const presupuestos = validarLista(valor.presupuestos, 'contexto.presupuestos', presupuestoIA)
  if (!presupuestos.ok) return presupuestos

  const metas = validarLista(valor.metas, 'contexto.metas', metaIA)
  if (!metas.ok) return metas

  return {
    ok: true,
    valor: {
      nombre: limpiarTexto(valor.nombre),
      mes: limpiarTexto(valor.mes, 40),
      moneda: valor.moneda,
      ingresosMes: valor.ingresosMes,
      gastosMes: valor.gastosMes,
      categorias: categorias.valor,
      presupuestos: presupuestos.valor,
      metas: metas.valor,
    },
  }
}

/**
 * Valida el cuerpo que manda PanelChat: el historial (máximo 20 mensajes, el
 * último del usuario) y el contexto financiero, que puede venir en null si no
 * cargó. Los mensajes no se limpian: el usuario puede escribir en varias líneas.
 */
export function validarCuerpoChat(
  cuerpo: unknown,
): Resultado<{ messages: MensajeChat[]; contexto: ContextoChat | null }> {
  if (!esObjeto(cuerpo)) return falla('El cuerpo debe ser un objeto')

  const { messages } = cuerpo
  if (!Array.isArray(messages) || messages.length === 0) {
    return falla('messages debe ser una lista con al menos un mensaje')
  }
  if (messages.length > LIMITES_IA.mensajes) {
    return falla(`La conversación no puede mandar más de ${LIMITES_IA.mensajes} mensajes`)
  }

  const validados: MensajeChat[] = []
  for (const m of messages) {
    if (!esObjeto(m) || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') {
      return falla('Cada mensaje debe tener role "user" o "assistant" y un content de texto')
    }
    const max = m.role === 'user' ? LIMITES_IA.caracteresUsuario : LIMITES_IA.caracteresAsistente
    if (m.content.length > max) {
      return falla(
        m.role === 'user'
          ? `Tu mensaje no puede pasar de ${LIMITES_IA.caracteresUsuario} caracteres`
          : 'Una respuesta del historial es demasiado larga',
      )
    }
    validados.push({ role: m.role, content: m.content })
  }

  const ultimo = validados[validados.length - 1]
  if (ultimo.role !== 'user' || !ultimo.content.trim()) {
    return falla('El último mensaje debe ser una pregunta del usuario')
  }

  const contexto = validarContexto(cuerpo.contexto)
  if (!contexto.ok) return contexto

  return { ok: true, valor: { messages: validados, contexto: contexto.valor } }
}

// ---- lectura del cuerpo -----------------------------------------------------

export type CuerpoLeido =
  | { ok: true; valor: unknown }
  | { ok: false; status: 400 | 413; error: string }

/**
 * Lee el JSON de la petición sin aceptar cuerpos enormes: primero mira
 * Content-Length y después el tamaño real, porque esa cabecera puede faltar.
 * Un JSON mal formado es 400 en vez del 500 genérico.
 */
export async function leerCuerpoJson(
  req: Request,
  maxBytes: number = LIMITES_IA.cuerpoBytes,
): Promise<CuerpoLeido> {
  const demasiadoGrande = { ok: false, status: 413, error: 'La petición es demasiado grande' } as const
  const largo = Number(req.headers.get('content-length'))
  if (Number.isFinite(largo) && largo > maxBytes) return demasiadoGrande

  const texto = await req.text()
  if (new TextEncoder().encode(texto).length > maxBytes) return demasiadoGrande

  try {
    return { ok: true, valor: JSON.parse(texto) }
  } catch {
    return { ok: false, status: 400, error: 'El cuerpo no es un JSON válido' }
  }
}

/**
 * Convierte datos a JSON para meterlos al prompt entre etiquetas. Se escapan
 * < y > (sigue siendo JSON válido) para que un nombre como "</datos_usuario>"
 * no pueda cerrar la etiqueta y hacerse pasar por una instrucción.
 */
export function jsonParaPrompt(datos: unknown): string {
  return JSON.stringify(datos, null, 2).replace(/</g, '\\u003c').replace(/>/g, '\\u003e')
}

/** Redondea a 2 decimales para el prompt (los montos llegan con muchos decimales). */
export function dosDecimales(n: number): number {
  return Math.round(n * 100) / 100
}

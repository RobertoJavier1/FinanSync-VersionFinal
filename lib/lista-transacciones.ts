// Paginación y agrupación por día de la lista de Transacciones.
//
// La página ya trae todas las transacciones del mes (los filtros y los totales
// las necesitan completas); esto solo decide cuáles se ven a la vez y con qué
// título de día. Son funciones puras para poder probarlas sin React.

export const POR_PAGINA = 20

export interface Pagina<T> {
  items: T[]
  pagina: number       // la página que se muestra de verdad (1..totalPaginas)
  totalPaginas: number // al menos 1, aunque no haya elementos
  desde: number        // posición del primer elemento mostrado (1-based), 0 si no hay
  hasta: number        // posición del último elemento mostrado
  total: number
}

// Devuelve los elementos de `pagina`. Si la página pedida ya no existe (por
// ejemplo, se borró la única transacción de la última página) se muestra la
// última que sí existe, en vez de una lista vacía.
export function paginar<T>(items: T[], pagina: number, porPagina = POR_PAGINA): Pagina<T> {
  const total = items.length
  const totalPaginas = Math.max(1, Math.ceil(total / porPagina))
  const actual = Math.min(Math.max(1, Math.floor(pagina) || 1), totalPaginas)
  const inicio = (actual - 1) * porPagina
  const visibles = items.slice(inicio, inicio + porPagina)
  return {
    items: visibles,
    pagina: actual,
    totalPaginas,
    desde: visibles.length > 0 ? inicio + 1 : 0,
    hasta: inicio + visibles.length,
    total,
  }
}

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

// fecha local de `d` como "YYYY-MM-DD", sin pasar por UTC
function isoLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// "Hoy", "Ayer" o "Lunes 8 dic". La fecha se arma con sus números y no con
// new Date("YYYY-MM-DD"), que la tomaría como UTC y en Guatemala caería en el
// día anterior.
export function tituloDia(fechaISO: string, hoy: Date): string {
  const [anio, mes, dia] = fechaISO.split('-').map(Number)
  const fecha = new Date(anio, mes - 1, dia)
  const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1)
  if (fechaISO === isoLocal(hoy)) return 'Hoy'
  if (fechaISO === isoLocal(ayer)) return 'Ayer'
  return `${DIAS[fecha.getDay()]} ${dia} ${MESES[mes - 1]}`
}

// primer y último día del mes como "YYYY-MM-DD", para el min y max del
// calendario del filtro de día: así no se puede elegir un día de otro mes
export function rangoMes(mes: number, anio: number): { min: string; max: string } {
  const ultimoDia = new Date(anio, mes, 0).getDate() // día 0 del mes siguiente = último de este
  const mm = String(mes).padStart(2, '0')
  return { min: `${anio}-${mm}-01`, max: `${anio}-${mm}-${String(ultimoDia).padStart(2, '0')}` }
}

// mensaje cuando el día elegido en el filtro no tiene transacciones
export function mensajeDiaSinTransacciones(fechaISO: string, hoy: Date): string {
  const titulo = tituloDia(fechaISO, hoy)
  if (titulo === 'Hoy' || titulo === 'Ayer') return `No tienes transacciones ${titulo.toLowerCase()}.`
  return `No tienes transacciones el ${titulo.toLowerCase()}.`
}

export interface GrupoDia<T> {
  fechaISO: string
  titulo: string
  items: T[]
}

// Agrupa elementos consecutivos con la misma fecha, respetando el orden en que
// vienen (la lista llega ordenada por fecha, de la más reciente a la más vieja).
export function agruparPorDia<T extends { fechaISO: string }>(items: T[], hoy: Date): GrupoDia<T>[] {
  const grupos: GrupoDia<T>[] = []
  for (const item of items) {
    const ultimo = grupos[grupos.length - 1]
    if (ultimo && ultimo.fechaISO === item.fechaISO) {
      ultimo.items.push(item)
    } else {
      grupos.push({ fechaISO: item.fechaISO, titulo: tituloDia(item.fechaISO, hoy), items: [item] })
    }
  }
  return grupos
}

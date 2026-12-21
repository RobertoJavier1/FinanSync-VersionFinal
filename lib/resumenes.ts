// Sumas de las filas que ya vienen agrupadas desde Postgres (resumen_saldo_total
// de 0008 y reporte_comparativa_mensual de 0003).
//
// Postgres suma por tipo y por moneda_origen; aquí se convierte cada grupo a la
// moneda activa del usuario y se juntan. También están las sumas de las
// transacciones de un mes que ya se cargaron (sumarTransacciones y
// gastoPorCategoria), para que las páginas no las repitan. Son funciones puras (reciben
// `convertir` y la fecha de hoy) para poder probarlas sin Supabase ni React.

type Convertir = (monto: number, monedaOrigen: string) => number

interface FilaPorTipo {
  tipo: 'income' | 'expense'
  monedaOrigen: string
  total: number
}

interface FilaPorMes extends FilaPorTipo {
  anio: number
  mes: number // 1-12
}

export interface Totales {
  ingresos: number
  gastos: number
}

export interface PuntoMensual extends Totales {
  anio: number
  mes: number // 1-12
}

// junta las filas de varias monedas en un total de ingresos y otro de gastos
export function sumarPorTipo(filas: FilaPorTipo[], convertir: Convertir): Totales {
  let ingresos = 0
  let gastos = 0
  for (const f of filas) {
    const monto = convertir(f.total, f.monedaOrigen)
    if (f.tipo === 'income') ingresos += monto
    else gastos += monto
  }
  return { ingresos, gastos }
}

// Cuántos meses pedirle a reporte_comparativa_mensual para armar una serie de
// `meses`: uno más, porque la función calcula su ventana con current_date en
// UTC. Entre las 18:00 y la medianoche del último día del mes (hora de
// Guatemala), para Postgres ya es el mes siguiente y la ventana se corre uno
// hacia adelante; pidiendo uno extra, el mes más viejo de la serie sigue
// incluido. serieMensual descarta lo que sobre.
export function mesesAPedir(meses: number): number {
  return meses + 1
}

// arma los últimos `meses` meses hasta el de `hoy` (incluido), en orden, con 0
// en los meses sin movimientos
export function serieMensual(
  filas: FilaPorMes[],
  convertir: Convertir,
  hoy: Date,
  meses = 6,
): PuntoMensual[] {
  return Array.from({ length: meses }, (_, i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - (meses - 1) + i, 1)
    const anio = d.getFullYear()
    const mes = d.getMonth() + 1
    const delMes = filas.filter((f) => f.anio === anio && f.mes === mes)
    return { anio, mes, ...sumarPorTipo(delMes, convertir) }
  })
}

// lo que se necesita de una transaccion para sumarla (Transaccion de
// lib/transacciones.ts lo cumple)
interface Movimiento {
  tipo: 'income' | 'expense'
  monedaOrigen: string
  monto: number
  categoria: string
}

export interface GastoCategoria {
  categoria: string
  monto: number
  porcentaje: number // 0-100, sobre el total de gastos, sin redondear
}

// igual que sumarPorTipo, pero con transacciones sueltas en vez de filas ya
// agrupadas por Postgres: cada transaccion es una "fila" con su monto como total
export function sumarTransacciones(transacciones: Movimiento[], convertir: Convertir): Totales {
  return sumarPorTipo(
    transacciones.map((t) => ({ tipo: t.tipo, monedaOrigen: t.monedaOrigen, total: t.monto })),
    convertir,
  )
}

// gasto de cada categoria en la moneda activa, de mayor a menor, con su
// porcentaje sobre el total de gastos. los ingresos no cuentan
export function gastoPorCategoria(transacciones: Movimiento[], convertir: Convertir): GastoCategoria[] {
  const porCategoria = new Map<string, number>()
  let total = 0
  for (const t of transacciones) {
    if (t.tipo !== 'expense') continue
    const monto = convertir(t.monto, t.monedaOrigen)
    porCategoria.set(t.categoria, (porCategoria.get(t.categoria) ?? 0) + monto)
    total += monto
  }

  return Array.from(porCategoria, ([categoria, monto]) => ({
    categoria,
    monto,
    porcentaje: total > 0 ? (monto / total) * 100 : 0,
  })).sort((a, b) => b.monto - a.monto)
}

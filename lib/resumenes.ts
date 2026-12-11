// Sumas de las filas que ya vienen agrupadas desde Postgres (resumen_saldo_total
// de 0008 y reporte_comparativa_mensual de 0003).
//
// Postgres suma por tipo y por moneda_origen; aquí se convierte cada grupo a la
// moneda activa del usuario y se juntan. Son funciones puras (reciben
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

// Progreso de presupuestos y metas: lo usan las páginas de Presupuestos y Metas
// y las dos pestañas del Asistente, para que todas muestren el mismo número.
//
// Postgres suma el gasto por categoría y moneda (gasto_por_categoria de 0010);
// aquí se convierte a la moneda activa del usuario y se compara con el límite.
// Son funciones puras (reciben `convertir`), como las de lib/resumenes.ts.
//
// Los porcentajes van sin redondear: cada pantalla decide cuántos decimales
// muestra, y los avisos de 80% y 100% se comparan con el valor exacto.

type Convertir = (monto: number, monedaOrigen: string) => number

interface GastoCategoria {
  idCategoria: string
  monedaOrigen: string
  total: number
}

interface DatosPresupuesto {
  idCategoria: string
  limiteMonthly: number
  monedaOrigen: string
}

interface DatosMeta {
  objetivo: number
  actual: number
  monedaOrigen: string
}

// montos ya convertidos a la moneda activa del usuario
export interface ProgresoPresupuesto {
  limite: number
  gastado: number
  restante: number // negativo si se paso del limite
  porcentaje: number
}

export interface ProgresoMeta {
  objetivoConvertido: number
  actualConvertido: number
  porcentaje: number
}

// sin limite (o sin objetivo) no hay porcentaje que calcular: 0, no Infinity
function calcularPorcentaje(parte: number, total: number): number {
  return total > 0 ? (parte / total) * 100 : 0
}

// agrega a cada presupuesto su limite convertido, lo gastado y lo que queda
export function progresoPresupuestos<P extends DatosPresupuesto>(
  presupuestos: P[],
  gastos: GastoCategoria[],
  convertir: Convertir,
): (P & ProgresoPresupuesto)[] {
  // una categoria trae una fila por moneda: se convierten antes de sumarlas
  const gastoPorId = new Map<string, number>()
  for (const g of gastos) {
    const monto = convertir(g.total, g.monedaOrigen)
    gastoPorId.set(g.idCategoria, (gastoPorId.get(g.idCategoria) ?? 0) + monto)
  }

  return presupuestos.map((p) => {
    const limite = convertir(p.limiteMonthly, p.monedaOrigen)
    const gastado = gastoPorId.get(p.idCategoria) ?? 0
    return {
      ...p,
      limite,
      gastado,
      restante: limite - gastado,
      porcentaje: calcularPorcentaje(gastado, limite),
    }
  })
}

// suma de todos los presupuestos del mes, para la tarjeta de resumen
export function totalPresupuestos(
  presupuestos: Pick<ProgresoPresupuesto, 'limite' | 'gastado'>[],
): ProgresoPresupuesto {
  let limite = 0
  let gastado = 0
  for (const p of presupuestos) {
    limite += p.limite
    gastado += p.gastado
  }
  return { limite, gastado, restante: limite - gastado, porcentaje: calcularPorcentaje(gastado, limite) }
}

// agrega a cada meta sus montos convertidos y el porcentaje. El porcentaje sale
// de los montos originales: los dos estan en la misma moneda, asi que no depende
// de las tasas de cambio
export function progresoMetas<M extends DatosMeta>(
  metas: M[],
  convertir: Convertir,
): (M & ProgresoMeta)[] {
  return metas.map((m) => ({
    ...m,
    objetivoConvertido: convertir(m.objetivo, m.monedaOrigen),
    actualConvertido: convertir(m.actual, m.monedaOrigen),
    porcentaje: calcularPorcentaje(m.actual, m.objetivo),
  }))
}

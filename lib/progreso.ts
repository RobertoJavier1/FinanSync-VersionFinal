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
  restante: number // lo que falta, nunca negativo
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

// agrega a cada meta sus montos convertidos, lo que falta y el porcentaje. El porcentaje sale
// de los montos originales: los dos estan en la misma moneda, asi que no depende
// de las tasas de cambio
export function progresoMetas<M extends DatosMeta>(
  metas: M[],
  convertir: Convertir,
): (M & ProgresoMeta)[] {
  return metas.map((m) => {
    const objetivoConvertido = convertir(m.objetivo, m.monedaOrigen)
    const actualConvertido = convertir(m.actual, m.monedaOrigen)
    return {
      ...m,
      objetivoConvertido,
      actualConvertido,
      restante: Math.max(0, objetivoConvertido - actualConvertido),
      porcentaje: calcularPorcentaje(m.actual, m.objetivo),
    }
  })
}

// suma de todas las metas, para la tarjeta de resumen
export function totalMetas(
  metas: Pick<ProgresoMeta, 'objetivoConvertido' | 'actualConvertido'>[],
): { objetivo: number; ahorrado: number; restante: number; porcentaje: number } {
  let objetivo = 0
  let ahorrado = 0
  for (const m of metas) {
    objetivo += m.objetivoConvertido
    ahorrado += m.actualConvertido
  }
  return { objetivo, ahorrado, restante: objetivo - ahorrado, porcentaje: calcularPorcentaje(ahorrado, objetivo) }
}

// cuanto hay que ahorrar al mes para llegar a tiempo, redondeado hacia arriba.
// 0 si la meta ya vencio o no tiene fecha limite
export function aporteMensual(restante: number, dias: number): number {
  return dias > 0 ? Math.ceil(restante / Math.ceil(dias / 30)) : 0
}

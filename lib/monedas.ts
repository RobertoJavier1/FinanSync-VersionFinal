// Símbolo de cada moneda soportada, en un solo lugar. Antes estaba copiado en
// cinco archivos (FinanzasContext, Presupuestos, Metas, Agregar transacción y
// Perspectivas). Quien lo usa pone '$' si la moneda no está en la lista.

export const SIMBOLOS: Record<string, string> = {
  MXN: '$', USD: '$', EUR: '€', GTQ: 'Q', COP: '$', ARS: '$',
}

// Nombres de los meses, en un solo lugar. Antes había seis listas en cuatro
// formatos ('Enero', 'Ene', 'enero', 'ene'); cada pantalla toma de aquí la que
// necesita y la pasa a minúsculas si hace falta. Sin dependencias: lo usan
// tanto las páginas como el job del estado de cuenta en el servidor.

/** 'Enero' … 'Diciembre'. Índice 0 = enero (mes 1 → MESES[0]). */
export const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
] as const

/** 'Ene' … 'Dic': las tres primeras letras de cada mes. */
export const MESES_CORTOS = MESES.map((m) => m.slice(0, 3))

/** "YYYY-MM-DD" → "14 feb 2026". La fecha se lee con sus números, sin Date. */
export function formatearFecha(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  return `${d} ${MESES_CORTOS[m - 1].toLowerCase()} ${y}`
}

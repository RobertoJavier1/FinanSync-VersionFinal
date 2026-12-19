// Validación de los montos que escribe el usuario. La comparten Agregar
// transacción, Presupuesto y Metas.

export const ERROR_MONTO = 'El monto debe ser mayor que 0'

/**
 * Convierte el texto de un campo de monto a número, redondeado a centavos como
 * lo guarda la base (numeric(14,2)). Devuelve null si no es un monto mayor que 0.
 *
 * Se redondea antes de comparar: 0.001 es mayor que 0, pero la base lo
 * guardaría como 0.00.
 */
export function leerMonto(texto: string): number | null {
  const monto = Math.round(Number(texto) * 100) / 100
  return Number.isFinite(monto) && monto > 0 ? monto : null
}

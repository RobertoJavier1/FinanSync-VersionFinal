// Fecha local de `d` como "YYYY-MM-DD", sin pasar por UTC.
//
// new Date().toISOString() da la fecha en UTC: en Guatemala, después de las
// 18:00 ya es la de mañana (y el último día del mes, la del mes siguiente).
export function isoLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

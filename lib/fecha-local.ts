// Fecha local de `d` como "YYYY-MM-DD", sin pasar por UTC.
//
// new Date().toISOString() da la fecha en UTC: en Guatemala, después de las
// 18:00 ya es la de mañana (y el último día del mes, la del mes siguiente).
export function isoLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Días de calendario desde hoy hasta `isoDate` ("YYYY-MM-DD"). 0 si ya pasó, si
// es hoy o si no hay fecha.
//
// "Hoy" es la fecha del dispositivo. No se usa new Date(isoDate) porque la lee
// como medianoche en UTC: en Guatemala, desde las 18:00 salía un día de menos.
// Date.UTC se usa solo para restar dos fechas sin hora: ahí todos los días
// duran 24 horas, aunque haya cambio de horario.
export function diasRestantes(isoDate: string, hoy: Date = new Date()): number {
  if (!isoDate) return 0
  const [anio, mes, dia] = isoDate.split('-').map(Number)
  const limite = Date.UTC(anio, mes - 1, dia)
  const actual = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
  return Math.max(0, Math.round((limite - actual) / (1000 * 60 * 60 * 24)))
}

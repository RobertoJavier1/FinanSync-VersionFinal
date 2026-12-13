// Fecha de hoy en Guatemala, igual que la usa Postgres para los limites diarios
// de IA (now() at time zone 'America/Guatemala'). Sirve en el servidor y en el
// navegador: el navegador del usuario puede estar en otra zona horaria.

const formato = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Guatemala',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// "YYYY-MM-DD" del dia en Guatemala en el instante `ahora`
export function fechaGuatemala(ahora: Date): string {
  return formato.format(ahora)
}

// milisegundos que faltan para la proxima medianoche de Guatemala. Guatemala
// esta en UTC-6 todo el año (no cambia de horario), asi que su medianoche es
// siempre a las 06:00 UTC
export function msHastaMedianocheGuatemala(ahora: Date): number {
  const siguiente = new Date(ahora)
  siguiente.setUTCHours(6, 0, 0, 0)
  if (siguiente.getTime() <= ahora.getTime()) siguiente.setUTCDate(siguiente.getUTCDate() + 1)
  return siguiente.getTime() - ahora.getTime()
}

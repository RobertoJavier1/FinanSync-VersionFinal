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

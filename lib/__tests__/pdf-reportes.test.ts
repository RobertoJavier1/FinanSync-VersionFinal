// Pruebas de lib/pdf-reportes.ts con datos falsos. jsPDF no comprime el
// contenido, asi que los textos dibujados se pueden buscar en el archivo.
import { describe, expect, it } from 'vitest'
import { crearPdfReportes, type DatosPdfReportes } from '@/lib/pdf-reportes'

const datos: DatosPdfReportes = {
  vista: 'mensual',
  meses: 6,
  comparativa: [
    { label: 'Nov 2026', ingresos: 1000, gastos: 400 },
    { label: 'Dic 2026', ingresos: 500, gastos: 800 },
  ],
  promedios: [
    { categoria: 'Comida', promedio: 150, total: 900 },
    { categoria: 'Transporte', promedio: 50, total: 300 },
  ],
  totalIngresos: 1500,
  totalGastos: 1200,
  formatear: (monto) => `Q${monto.toFixed(2)}`,
}

async function textoPdf(cambios: Partial<DatosPdfReportes> = {}) {
  return (await crearPdfReportes({ ...datos, ...cambios })).output()
}

describe('crearPdfReportes', () => {
  it('incluye los totales, los periodos y el promedio de cada categoria', async () => {
    const pdf = await textoPdf()
    for (const texto of ['Reporte Financiero', 'Q1500.00', 'Q1200.00', 'Nov 2026', 'Dic 2026', 'Transporte', 'Q50.00', 'Q300.00']) {
      expect(pdf).toContain(texto)
    }
    expect(pdf).not.toContain('Sin datos')
  })

  it('escala el eje de la grafica al monto mas alto', async () => {
    const pdf = await textoPdf()
    for (const paso of ['Q0.00', 'Q250.00', 'Q500.00', 'Q750.00', 'Q1000.00']) {
      expect(pdf).toContain(`(${paso})`)
    }
  })

  it('sin movimientos ni gastos lo dice en vez de fallar', async () => {
    const pdf = await textoPdf({ comparativa: [], promedios: [], totalIngresos: 0, totalGastos: 0 })
    expect(pdf).toContain('Sin datos en este periodo')
    expect(pdf).toContain('No hay gastos en este periodo')
  })
})

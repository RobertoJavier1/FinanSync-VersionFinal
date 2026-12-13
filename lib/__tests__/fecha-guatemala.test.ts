// Pruebas de lib/fecha-guatemala.ts: el dia de los limites de IA es el de
// Guatemala (UTC-6), aunque el navegador o el servidor esten en otra zona
import { describe, expect, it } from 'vitest'
import { fechaGuatemala, msHastaMedianocheGuatemala } from '@/lib/fecha-guatemala'

describe('fechaGuatemala', () => {
  it('a las 23:30 de Guatemala sigue siendo el mismo dia aunque en UTC ya sea el siguiente', () => {
    expect(fechaGuatemala(new Date('2026-12-12T05:30:00Z'))).toBe('2026-12-11')
  })

  it('cambia de dia a las 06:00 UTC', () => {
    expect(fechaGuatemala(new Date('2026-12-12T06:00:00Z'))).toBe('2026-12-12')
  })
})

describe('msHastaMedianocheGuatemala', () => {
  it('cuenta hasta las 06:00 UTC del mismo dia si todavia no pasaron', () => {
    expect(msHastaMedianocheGuatemala(new Date('2026-12-12T05:30:00Z'))).toBe(30 * 60 * 1000)
  })

  it('cuenta hasta las 06:00 UTC del dia siguiente si ya pasaron', () => {
    expect(msHastaMedianocheGuatemala(new Date('2026-12-12T06:00:00Z'))).toBe(24 * 60 * 60 * 1000)
  })
})

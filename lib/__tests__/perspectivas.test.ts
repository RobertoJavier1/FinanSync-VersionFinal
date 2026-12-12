// Pruebas de lib/perspectivas.ts: validar lo que devuelve el modelo (o lo
// guardado en la base) y la huella de los datos
import { describe, expect, it } from 'vitest'
import { huellaPerspectivas, validarPerspectivas } from '@/lib/perspectivas'

const base = {
  ingresos: 5000,
  gastos: 3200,
  categorias: ['Alimentación', 'Transporte'],
  presupuestos: [{ categoria: 'Alimentación', limite: 1500, gastado: 1200, porcentaje: 80 }],
  metas: [],
  moneda: 'GTQ',
}

describe('validarPerspectivas', () => {
  it('acepta el objeto del modelo y la lista guardada en la base', () => {
    const lista = [{ titulo: 'Bien', descripcion: 'Vas bien', tipo: 'positivo' }]
    expect(validarPerspectivas({ perspectivas: lista })).toEqual(lista)
    expect(validarPerspectivas(lista)).toEqual(lista)
  })

  it('descarta las tarjetas mal armadas y el ahorro que no es positivo', () => {
    const resultado = validarPerspectivas({
      perspectivas: [
        { titulo: 'Ok', descripcion: 'Texto', tipo: 'alerta', ahorro: 0 },
        { titulo: '', descripcion: 'Sin titulo', tipo: 'alerta' },
        { titulo: 'Tipo raro', descripcion: 'x', tipo: 'otro' },
        { titulo: 'Ahorro', descripcion: 'y', tipo: 'sugerencia', ahorro: 150 },
      ],
    })
    expect(resultado).toEqual([
      { titulo: 'Ok', descripcion: 'Texto', tipo: 'alerta' },
      { titulo: 'Ahorro', descripcion: 'y', tipo: 'sugerencia', ahorro: 150 },
    ])
  })

  it('devuelve null si no queda ninguna tarjeta valida', () => {
    expect(validarPerspectivas(null)).toBeNull()
    expect(validarPerspectivas({ perspectivas: [] })).toBeNull()
    expect(validarPerspectivas('texto')).toBeNull()
  })
})

describe('huellaPerspectivas', () => {
  it('da lo mismo con los mismos datos', () => {
    expect(huellaPerspectivas(base)).toBe(huellaPerspectivas({ ...base }))
  })

  it('cambia si cambia cualquier dato', () => {
    const original = huellaPerspectivas(base)
    expect(huellaPerspectivas({ ...base, gastos: 3201 })).not.toBe(original)
    expect(huellaPerspectivas({ ...base, moneda: 'USD' })).not.toBe(original)
    expect(huellaPerspectivas({ ...base, metas: [{ nombre: 'Viaje' }] })).not.toBe(original)
  })
})

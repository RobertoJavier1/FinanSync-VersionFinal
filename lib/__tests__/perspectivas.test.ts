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

  it('da lo mismo aunque presupuestos, metas y categorias lleguen en otro orden', () => {
    const datos = {
      ...base,
      categorias: ['Transporte', 'Alimentación'],
      presupuestos: [
        { categoria: 'Transporte', limite: 500, gastado: 100, porcentaje: 20 },
        { categoria: 'Alimentación', limite: 1500, gastado: 1200, porcentaje: 80 },
      ],
      metas: [{ nombre: 'Viaje', objetivo: 3000 }, { nombre: 'Celular', objetivo: 2500 }],
    }
    const alReves = {
      ...datos,
      categorias: [...datos.categorias].reverse(),
      presupuestos: [...datos.presupuestos].reverse(),
      metas: [...datos.metas].reverse(),
    }
    expect(huellaPerspectivas(alReves)).toBe(huellaPerspectivas(datos))
  })

  it('ignora diferencias de redondeo por debajo del centavo', () => {
    // 0.1 + 0.2 = 0.30000000000000004 segun el orden de la suma
    expect(huellaPerspectivas({ ...base, gastos: 0.1 + 0.2 })).toBe(huellaPerspectivas({ ...base, gastos: 0.3 }))
  })

  it('cambia si cambia cualquier dato', () => {
    const original = huellaPerspectivas(base)
    expect(huellaPerspectivas({ ...base, gastos: 3201 })).not.toBe(original)
    expect(huellaPerspectivas({ ...base, moneda: 'USD' })).not.toBe(original)
    expect(huellaPerspectivas({ ...base, metas: [{ nombre: 'Viaje' }] })).not.toBe(original)
  })
})

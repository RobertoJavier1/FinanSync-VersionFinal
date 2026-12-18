// Pruebas de las partes puras de lib/correo.ts. No mandan correos.
import { describe, expect, it } from 'vitest'
import { escaparHtml, htmlEstadoCuenta } from '@/lib/correo'

const BASE = { mes: 'noviembre', anio: 2026, ingresos: '1,000.00 GTQ', gastos: '400.00 GTQ', balance: '600.00 GTQ' }

describe('escaparHtml', () => {
  it('escapa los cinco caracteres especiales', () => {
    expect(escaparHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;')
  })

  it('deja igual un texto normal, con acentos', () => {
    expect(escaparHtml('José Núñez')).toBe('José Núñez')
  })

  it('escapa & antes que lo demás', () => {
    // si & fuera al final, el "&lt;" recien puesto quedaria como "&amp;lt;"
    expect(escaparHtml('<')).toBe('&lt;')
  })
})

describe('htmlEstadoCuenta', () => {
  it('el nombre con etiquetas llega como texto', () => {
    const html = htmlEstadoCuenta({ ...BASE, nombre: '<b>Ana</b><img src=x onerror=alert(1)>' })
    expect(html).toContain('Hola, &lt;b&gt;Ana&lt;/b&gt;&lt;img src=x onerror=alert(1)&gt;')
    expect(html).not.toContain('<b>Ana</b>')
    expect(html).not.toContain('<img')
  })

  it('sin nombre saluda solo con "Hola"', () => {
    expect(htmlEstadoCuenta({ ...BASE, nombre: null })).toContain('<p>Hola:</p>')
  })

  it('muestra los montos y el mes', () => {
    const html = htmlEstadoCuenta({ ...BASE, nombre: 'Ana' })
    expect(html).toContain('noviembre de 2026')
    expect(html).toContain('<strong>600.00 GTQ</strong>')
  })
})

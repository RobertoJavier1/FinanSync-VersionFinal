// Pruebas de las reglas de imagenes de facturas (lib/validar-imagen.ts): solo
// jpeg, png o webp de hasta 5 MB, y el corte por Content-Length antes de leer
// el cuerpo. Se corren con `npm test`.
import { describe, expect, it } from 'vitest'
import {
  MENSAJE_IMAGEN_GRANDE,
  TAMANO_MAXIMO_FACTURA,
  peticionDemasiadoGrande,
  validarImagenFactura,
} from '@/lib/validar-imagen'

// crea un File del tamaño y tipo pedidos sin reservar memoria de verdad para
// el contenido: el tamaño se sobreescribe
function archivo(tamano: number, tipo: string): File {
  const f = new File(['x'], 'factura', { type: tipo })
  Object.defineProperty(f, 'size', { value: tamano })
  return f
}

describe('validarImagenFactura', () => {
  it('acepta jpeg, png y webp dentro del limite', () => {
    expect(validarImagenFactura(archivo(1024, 'image/jpeg'))).toBeNull()
    expect(validarImagenFactura(archivo(1024, 'image/png'))).toBeNull()
    expect(validarImagenFactura(archivo(1024, 'image/webp'))).toBeNull()
  })

  it('acepta una imagen de exactamente 5 MB', () => {
    expect(validarImagenFactura(archivo(TAMANO_MAXIMO_FACTURA, 'image/jpeg'))).toBeNull()
  })

  it('rechaza una imagen de mas de 5 MB', () => {
    expect(validarImagenFactura(archivo(TAMANO_MAXIMO_FACTURA + 1, 'image/jpeg'))).toBe(MENSAJE_IMAGEN_GRANDE)
  })

  it('rechaza formatos que no son jpeg, png o webp', () => {
    for (const tipo of ['image/heic', 'image/gif', 'application/pdf', '']) {
      expect(validarImagenFactura(archivo(1024, tipo))).toMatch(/Formato no soportado/)
    }
  })

  it('rechaza cuando no llega un archivo o viene vacio', () => {
    expect(validarImagenFactura(null)).toBe('No se recibió ninguna imagen')
    expect(validarImagenFactura('texto')).toBe('No se recibió ninguna imagen')
    expect(validarImagenFactura(archivo(0, 'image/jpeg'))).toBe('No se recibió ninguna imagen')
  })
})

describe('peticionDemasiadoGrande', () => {
  const peticion = (largo?: string) =>
    new Request('http://localhost/api/facturas', {
      method: 'POST',
      headers: largo === undefined ? {} : { 'content-length': largo },
    })

  it('deja pasar una peticion de 5 MB (el margen cubre los demas campos)', () => {
    expect(peticionDemasiadoGrande(peticion(String(TAMANO_MAXIMO_FACTURA)))).toBe(false)
  })

  it('rechaza una peticion de 10 MB', () => {
    expect(peticionDemasiadoGrande(peticion(String(10 * 1024 * 1024)))).toBe(true)
  })

  it('no rechaza si no viene el encabezado content-length', () => {
    expect(peticionDemasiadoGrande(peticion())).toBe(false)
  })
})

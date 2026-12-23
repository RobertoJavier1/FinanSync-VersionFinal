// Pruebas de lib/gcs.ts con @google-cloud/storage simulado: no se llama a
// Google Cloud.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const guardar = vi.fn(async () => {})
const archivo = vi.fn(() => ({ save: guardar }))
const pedirBucket = vi.fn(() => ({ file: archivo }))

vi.mock('@google-cloud/storage', () => ({
  Storage: class {
    bucket = pedirBucket
  },
}))

// el modulo guarda el bucket la primera vez que lo crea: se carga de nuevo en
// cada prueba para que una no use el de la anterior
let gcs: typeof import('@/lib/gcs')

beforeEach(async () => {
  vi.clearAllMocks()
  vi.resetModules()
  gcs = await import('@/lib/gcs')
})

afterEach(() => vi.unstubAllEnvs())

const subir = () => gcs.subirFactura('u1/t1.jpg', Buffer.from('x'), 'image/jpeg')

describe('bucket de facturas', () => {
  it('sin GCS_BUCKET_NAME el error dice que variable falta', async () => {
    vi.stubEnv('GCS_BUCKET_NAME', '')
    await expect(subir()).rejects.toThrow('GCS_BUCKET_NAME')
    await expect(gcs.urlFirmadaFactura('u1/t1.jpg')).rejects.toThrow('GCS_BUCKET_NAME')
    await expect(gcs.borrarFactura('u1/t1.jpg')).rejects.toThrow('GCS_BUCKET_NAME')
    expect(pedirBucket).not.toHaveBeenCalled()
  })

  it('con GCS_BUCKET_NAME guarda la imagen en ese bucket', async () => {
    vi.stubEnv('GCS_BUCKET_NAME', 'finansync-facturas-prueba')
    await subir()
    expect(pedirBucket).toHaveBeenCalledWith('finansync-facturas-prueba')
    expect(archivo).toHaveBeenCalledWith('u1/t1.jpg')
    expect(guardar).toHaveBeenCalledWith(Buffer.from('x'), { contentType: 'image/jpeg' })
  })
})

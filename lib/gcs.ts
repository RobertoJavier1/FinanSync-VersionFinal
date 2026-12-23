// Acceso a Google Cloud Storage para guardar las imágenes de facturas.
//
// El bucket es privado (impide acceso público), así que la app nunca guarda
// una URL directa: guarda el "path" del objeto y, para mostrarlo, pide una
// URL firmada de corta duración a través de este módulo.
//
// Usa la cuenta de servicio finansync-storage vía las variables GCS_* solo si
// están configuradas (desarrollo local). Si no, cae a las Application Default
// Credentials del entorno: en Cloud Run, la identidad asignada al servicio
// (finansync-runtime). Las dos cuentas tienen el rol Storage Object Admin solo
// sobre el bucket de facturas, no sobre el proyecto: no alcanzan ningún otro
// bucket.
import { Storage, Bucket } from '@google-cloud/storage'

// el cliente y el bucket se crean la primera vez que hace falta, no al cargar
// el módulo: Next.js importa este archivo durante "next build" para analizar
// las rutas API, y en ese momento GCS_BUCKET_NAME todavía no existe (esa
// variable solo se define en tiempo de ejecución, en Cloud Run)
let bucket: Bucket | null = null

function getBucket(): Bucket {
  if (!bucket) {
    // sin el nombre, la libreria falla con un mensaje generico que no dice que
    // variable falta. las rutas registran este error y al usuario le responden
    // el suyo, asi que el nombre de la variable no sale del servidor
    const nombre = process.env.GCS_BUCKET_NAME
    if (!nombre) {
      throw new Error('Falta la variable de entorno GCS_BUCKET_NAME: sin el nombre del bucket no se pueden guardar ni leer las facturas')
    }

    const email = process.env.GCS_CLIENT_EMAIL
    const clave = process.env.GCS_PRIVATE_KEY

    const storage = new Storage({
      projectId: process.env.GCS_PROJECT_ID,
      ...(email && clave
        ? {
            credentials: {
              client_email: email,
              // el .env guarda los saltos de línea como "\n" literal; hay que
              // convertirlos a saltos de línea reales para que la clave sea válida
              private_key: clave.replace(/\\n/g, '\n'),
            },
          }
        : {}),
    })

    bucket = storage.bucket(nombre)
  }
  return bucket
}

export async function subirFactura(path: string, bytes: Buffer, contentType: string): Promise<void> {
  await getBucket().file(path).save(bytes, { contentType })
}

export async function urlFirmadaFactura(path: string): Promise<string> {
  const [url] = await getBucket().file(path).getSignedUrl({
    action: 'read',
    expires: Date.now() + 15 * 60 * 1000, // 15 minutos
  })
  return url
}

// borra la imagen de una factura. ignoreNotFound: si el objeto ya no existe
// (se borro antes o nunca se termino de subir) no es un error, el resultado
// es el mismo
export async function borrarFactura(path: string): Promise<void> {
  await getBucket().file(path).delete({ ignoreNotFound: true })
}

'use client'

import { useRef } from 'react'
import { Camera, Upload, X, FileText } from 'lucide-react'

interface Props {
  imagen: File | null
  previewUrl: string | null
  analizando: boolean
  error: string
  onSeleccionar: (e: React.ChangeEvent<HTMLInputElement>) => void
  onQuitar: () => void
  onReintentar: (imagen: File) => void // vuelve a leer la misma foto
}

// tomar o subir la foto de una factura, con su vista previa. solo es lo que se
// ve: la lectura con IA y la subida estan en la pagina de Agregar transaccion
export default function SeccionFactura({ imagen, previewUrl, analizando, error, onSeleccionar, onQuitar, onReintentar }: Props) {
  const inputCamaraRef = useRef<HTMLInputElement>(null)
  const inputArchivoRef = useRef<HTMLInputElement>(null)

  return (
    <div>
      <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
        Factura (Opcional)
      </p>

      {!previewUrl ? (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => inputCamaraRef.current?.click()}
            className="flex flex-col items-center justify-center gap-2 py-5 rounded-lg border-2 border-dashed border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-300 hover:border-green-400 hover:text-green-500 transition-colors text-sm font-medium"
          >
            <Camera className="w-5 h-5" />
            Tomar foto
          </button>
          <button
            type="button"
            onClick={() => inputArchivoRef.current?.click()}
            className="flex flex-col items-center justify-center gap-2 py-5 rounded-lg border-2 border-dashed border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-300 hover:border-green-400 hover:text-green-500 transition-colors text-sm font-medium"
          >
            <Upload className="w-5 h-5" />
            Subir imagen
          </button>
        </div>
      ) : (
        <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-600">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Vista previa de la factura"
            className="w-full max-h-64 object-contain bg-slate-100 dark:bg-slate-900"
          />
          {/* overlay mientras Gemini analiza la imagen, tapa la foto para que quede claro que esta ocupado */}
          {analizando && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/60 text-white text-sm">
              <div className="w-6 h-6 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              Analizando factura...
            </div>
          )}
          <button
            type="button"
            onClick={onQuitar}
            aria-label="Quitar factura"
            className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-900/70 text-white hover:bg-slate-900/90 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-700 text-xs text-slate-500 dark:text-slate-300">
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{imagen?.name}</span>
          </div>
        </div>
      )}

      {error ? (
        <p className="text-xs text-amber-500 mt-2">
          {imagen ? (
            <>
              {error} — puedes llenar el formulario manualmente o{' '}
              <button
                type="button"
                onClick={() => onReintentar(imagen)}
                className="underline font-medium hover:text-amber-600"
              >
                reintentar
              </button>
              .
            </>
          ) : (
            <>{error}</>
          )}
        </p>
      ) : (
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
          Al elegir la foto se intenta llenar el formulario automáticamente.
        </p>
      )}

      {/* inputs ocultos: capture=environment abre la camara directo en movil */}
      <input
        ref={inputCamaraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={onSeleccionar}
        className="hidden"
      />
      <input
        ref={inputArchivoRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={onSeleccionar}
        className="hidden"
      />
    </div>
  )
}

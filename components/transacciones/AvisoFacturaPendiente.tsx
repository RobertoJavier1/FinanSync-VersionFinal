'use client'

interface Props {
  error: string
  subiendo: boolean
  hayImagen: boolean // false si se quito la foto mientras se subia
  onContinuar: () => void
  onReintentar: () => void
}

// la transaccion se guardo pero la imagen de la factura no se pudo subir. va en
// lugar de Guardar (que crearia otra igual): reintentar la subida o seguir sin ella
export default function AvisoFacturaPendiente({ error, subiendo, hayImagen, onContinuar, onReintentar }: Props) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 p-4 space-y-3"
    >
      <p className="text-sm text-amber-700 dark:text-amber-400">
        La transacción se guardó, pero la imagen de la factura no se pudo subir
        {error ? `: ${error}` : '.'}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onContinuar}
          disabled={subiendo}
          className="w-full py-2.5 border border-amber-300 dark:border-amber-700 rounded-lg text-amber-700 dark:text-amber-400 font-medium hover:bg-amber-100 dark:hover:bg-amber-900/40 disabled:opacity-50 transition-colors text-sm"
        >
          Continuar sin imagen
        </button>
        <button
          type="button"
          onClick={onReintentar}
          disabled={subiendo || !hayImagen}
          className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white rounded-lg font-medium transition-colors text-sm"
        >
          {subiendo ? 'Subiendo...' : 'Reintentar subida'}
        </button>
      </div>
    </div>
  )
}

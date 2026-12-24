'use client'

import { CheckCircle, XCircle } from 'lucide-react'

export interface Mensaje { tipo: 'ok' | 'error'; texto: string }

// lo que la pagina de Configuracion le pasa a cada pestaña. el mensaje y saving
// son uno solo para todas: si se cambia de pestaña mientras algo se guarda, el
// resultado se ve en la nueva y sus botones siguen bloqueados
export interface PropsPestana {
  mensaje: Mensaje | null
  mostrar: (tipo: Mensaje['tipo'], texto: string) => void // se quita solo a los 3.5 s
  saving: boolean
  setSaving: (saving: boolean) => void
}

// resultado de guardar: verde si salio bien, rojo si fallo
export default function MensajeGuardado({ mensaje }: { mensaje: Mensaje | null }) {
  if (!mensaje) return null

  return (
    <div className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium ${
      mensaje.tipo === 'ok'
        ? 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800'
        : 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800'
    }`}>
      {mensaje.tipo === 'ok'
        ? <CheckCircle className="w-4 h-4 flex-shrink-0" />
        : <XCircle className="w-4 h-4 flex-shrink-0" />}
      {mensaje.texto}
    </div>
  )
}

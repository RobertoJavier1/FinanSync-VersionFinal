'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useNotif } from '@/context/NotifContext'
import MensajeGuardado, { type PropsPestana } from './MensajeGuardado'

// que avisos quiere recibir el usuario. los interruptores se guardan con el boton
export default function PestanaNotificaciones({ mensaje, mostrar, saving, setSaving }: PropsPestana) {
  const { notif, guardar } = useNotif()

  // toggles de notificaciones, true = activado
  const [notifPresupuesto, setNotifPresupuesto] = useState(notif.presupuesto)
  const [notifMetas, setNotifMetas] = useState(notif.metas)
  const [notifIA, setNotifIA] = useState(notif.ia)
  const [notifReporteMensual, setNotifReporteMensual] = useState(notif.reporteMensual)

  // sincroniza los toggles locales cuando el contexto carga valores de la base de datos
  useEffect(() => {
    setNotifPresupuesto(notif.presupuesto)
    setNotifMetas(notif.metas)
    setNotifIA(notif.ia)
    setNotifReporteMensual(notif.reporteMensual)
  }, [notif.presupuesto, notif.metas, notif.ia, notif.reporteMensual])

  async function guardarNotificaciones() {
    setSaving(true)
    try {
      await guardar({ presupuesto: notifPresupuesto, metas: notifMetas, ia: notifIA, reporteMensual: notifReporteMensual })
      mostrar('ok', 'Preferencias de notificaciones guardadas.')
    } catch {
      mostrar('error', 'No se pudieron guardar las preferencias.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-5 md:p-6 space-y-6">
      <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Notificaciones</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400">Elige qué alertas quieres recibir.</p>

      <MensajeGuardado mensaje={mensaje} />

      <div className="space-y-4">
        {[
          { label: 'Alertas de presupuesto', desc: 'Aviso cuando te acercas al límite de un presupuesto', value: notifPresupuesto, set: setNotifPresupuesto },
          { label: 'Progreso de metas', desc: 'Actualizaciones sobre el avance de tus metas de ahorro', value: notifMetas, set: setNotifMetas },
          { label: 'Recomendaciones IA', desc: 'Sugerencias personalizadas de Perspectivas IA', value: notifIA, set: setNotifIA },
          { label: 'Estado de cuenta mensual', desc: 'Recibe por correo el resumen del mes el día 1, con el detalle en PDF', value: notifReporteMensual, set: setNotifReporteMensual },
        ].map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-4 py-3 border-b border-slate-100 dark:border-slate-700 last:border-0">
            <div>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{item.label}</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{item.desc}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={item.value}
              aria-label={item.label}
              onClick={() => item.set(!item.value)}
              className={`w-11 h-6 rounded-full transition-colors relative overflow-hidden ${item.value ? 'bg-green-500' : 'bg-slate-200 dark:bg-slate-600'}`}
            >
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${item.value ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button
          onClick={guardarNotificaciones}
          disabled={saving}
          className="flex items-center justify-center gap-2 w-full sm:w-auto bg-green-500 hover:bg-green-600 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Guardar cambios
        </button>
      </div>
    </div>
  )
}

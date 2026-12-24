'use client'

import { useState } from 'react'
import { User, Bell, Shield, Palette, DollarSign } from 'lucide-react'
import type { Mensaje } from '@/components/configuracion/MensajeGuardado'
import PestanaPerfil from '@/components/configuracion/PestanaPerfil'
import PestanaNotificaciones from '@/components/configuracion/PestanaNotificaciones'
import PestanaSeguridad from '@/components/configuracion/PestanaSeguridad'
import PestanaApariencia from '@/components/configuracion/PestanaApariencia'
import PestanaFinanzas from '@/components/configuracion/PestanaFinanzas'

// definicion de las pestanas del menu lateral de configuracion
const tabs = [
  { id: 'perfil', label: 'Perfil', icon: User, Contenido: PestanaPerfil },
  { id: 'notificaciones', label: 'Notificaciones', icon: Bell, Contenido: PestanaNotificaciones },
  { id: 'seguridad', label: 'Seguridad', icon: Shield, Contenido: PestanaSeguridad },
  { id: 'apariencia', label: 'Apariencia', icon: Palette, Contenido: PestanaApariencia },
  { id: 'finanzas', label: 'Finanzas', icon: DollarSign, Contenido: PestanaFinanzas },
]

export default function ConfiguracionPage() {
  const [activeTab, setActiveTab] = useState('perfil')
  // cada pestaña se monta la primera vez que se abre y despues solo se oculta,
  // como en Asistente: asi no se pierde lo escrito sin guardar al ir a otra y volver
  const [visitadas, setVisitadas] = useState<Set<string>>(() => new Set(['perfil']))
  const [saving, setSaving] = useState(false)
  const [mensaje, setMensaje] = useState<Mensaje | null>(null)

  function abrir(id: string) {
    setVisitadas((prev) => (prev.has(id) ? prev : new Set(prev).add(id)))
    setActiveTab(id)
  }

  function mostrar(tipo: Mensaje['tipo'], texto: string) {
    setMensaje({ tipo, texto })
    setTimeout(() => setMensaje(null), 3500)
  }

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Configuración</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Administra tu cuenta y preferencias</p>
      </div>

      <div className="flex flex-col md:flex-row gap-4 md:gap-6">
        {/* Sidebar tabs: tira horizontal deslizable en movil, columna en escritorio */}
        <div className="w-full md:w-48 md:flex-shrink-0">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-2 flex gap-1 overflow-x-auto md:block md:gap-0 md:space-y-0.5">
            {tabs.map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => abrir(tab.id)}
                  className={`flex items-center gap-2 md:gap-3 shrink-0 whitespace-nowrap w-auto md:w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'bg-green-500 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1">
          {tabs.filter((tab) => visitadas.has(tab.id)).map(({ id, Contenido }) => (
            <div key={id} className={activeTab === id ? undefined : 'hidden'}>
              <Contenido mensaje={mensaje} mostrar={mostrar} saving={saving} setSaving={setSaving} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

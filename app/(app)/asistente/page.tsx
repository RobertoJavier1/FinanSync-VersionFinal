'use client'

// Asistente IA: junta en una sola página lo que antes eran Perspectivas IA y
// Chat IA. La pestaña activa va en la URL (?tab=chat) para que se pueda enlazar
// directo al chat y para que recargar la página no la cambie.
//
// Cada pestaña se monta la primera vez que se abre y despues solo se oculta:
// asi no se pierde la conversacion al ir a Perspectivas y volver, y abrir el
// chat no dispara de paso el analisis de Perspectivas (que llama a Gemini).
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Sparkles, MessageSquare } from 'lucide-react'
import PanelPerspectivas from '@/components/asistente/PanelPerspectivas'
import PanelChat from '@/components/asistente/PanelChat'

type Pestana = 'perspectivas' | 'chat'

const PESTANAS: { id: Pestana; label: string; icon: typeof Sparkles }[] = [
  { id: 'perspectivas', label: 'Perspectivas', icon: Sparkles },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
]

function Asistente() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const activa: Pestana = searchParams.get('tab') === 'chat' ? 'chat' : 'perspectivas'

  const [visitadas, setVisitadas] = useState<Set<Pestana>>(() => new Set([activa]))
  const [pregunta, setPregunta] = useState<{ id: number; texto: string } | null>(null)

  function abrir(pestana: Pestana) {
    setVisitadas((prev) => (prev.has(pestana) ? prev : new Set(prev).add(pestana)))
    router.replace(pestana === 'chat' ? '/asistente?tab=chat' : '/asistente', { scroll: false })
  }

  // una tarjeta de Perspectivas pide explicar una recomendacion en el chat
  function preguntar(texto: string) {
    setPregunta({ id: Date.now(), texto })
    abrir('chat')
  }

  // si se entra directo con ?tab=chat, esa pestaña ya cuenta como visitada
  const montadas = visitadas.has(activa) ? visitadas : new Set(visitadas).add(activa)

  return (
    <div className="flex flex-col h-full">
      <div className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-4 md:px-6 pt-4 flex-shrink-0">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100">Asistente IA</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
          Tu análisis del mes y un chat que conoce tus números
        </p>
        <div className="flex gap-1 mt-3" role="tablist">
          {PESTANAS.map(({ id, label, icon: Icono }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activa === id}
              onClick={() => abrir(id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
                activa === id
                  ? 'border-green-500 text-green-600 dark:text-green-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <Icono className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {montadas.has('perspectivas') && (
        <div className={activa === 'perspectivas' ? 'flex-1 overflow-y-auto' : 'hidden'}>
          <PanelPerspectivas onPreguntar={preguntar} />
        </div>
      )}
      {montadas.has('chat') && (
        <div className={activa === 'chat' ? 'flex-1 min-h-0' : 'hidden'}>
          <PanelChat pregunta={pregunta} />
        </div>
      )}
    </div>
  )
}

// useSearchParams necesita un Suspense alrededor para que el build no falle
export default function AsistentePage() {
  return (
    <Suspense fallback={null}>
      <Asistente />
    </Suspense>
  )
}

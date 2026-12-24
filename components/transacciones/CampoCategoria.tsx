'use client'

import NuevaCategoria from '@/components/NuevaCategoria'
import { useFinanzas } from '@/context/FinanzasContext'
import { useNuevaCategoria } from '@/hooks/useNuevaCategoria'

interface Props {
  categoria: string
  onElegir: (categoria: string) => void
  sugerida: string | null // la que leyo la IA en la factura y el usuario no tiene
  agregandoSugerida: boolean
  onAgregarSugerida: () => void
}

// selector de categoria de Agregar transaccion. debajo ofrece la categoria que
// sugiere la factura o, si no hay, "+ Nueva categoría"
export default function CampoCategoria({ categoria, onElegir, sugerida, agregandoSugerida, onAgregarSugerida }: Props) {
  const { finanzas, finanzasLoaded } = useFinanzas()
  const nueva = useNuevaCategoria(onElegir)
  // la sugerida y la escrita a mano no se agregan a la vez: mientras una se
  // guarda, el boton de la otra tambien se bloquea
  const agregando = agregandoSugerida || nueva.agregando

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-2">Categoría *</label>
      <select
        value={categoria}
        onChange={(e) => onElegir(e.target.value)}
        required
        // la lista sale de la configuracion: antes de cargar serian las
        // categorias por defecto, no las del usuario
        disabled={!finanzasLoaded}
        className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-200 outline-none focus:ring-2 focus:ring-green-500 cursor-pointer text-sm disabled:opacity-60 disabled:cursor-wait"
      >
        <option value="">{finanzasLoaded ? 'Selecciona una categoría' : 'Cargando categorías...'}</option>
        {finanzas.categorias.map((cat) => (
          <option key={cat} value={cat}>{cat}</option>
        ))}
      </select>

      {sugerida && (
        <div className="mt-2 flex items-center justify-between gap-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg px-3 py-2">
          <p className="text-xs text-green-700 dark:text-green-400">
            La factura sugiere la categoría <span className="font-semibold">{sugerida}</span>, que no tienes agregada.
          </p>
          <button
            type="button"
            onClick={onAgregarSugerida}
            disabled={agregando || !finanzasLoaded}
            className="shrink-0 text-xs font-medium text-green-700 dark:text-green-400 underline disabled:opacity-50"
          >
            {agregando ? 'Agregando...' : 'Agregar y usar'}
          </button>
        </div>
      )}

      <NuevaCategoria estado={{ ...nueva, agregando }} oculta={sugerida !== null} />
    </div>
  )
}

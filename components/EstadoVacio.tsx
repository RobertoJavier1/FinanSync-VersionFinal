import Link from 'next/link'
import { Plus, type LucideIcon } from 'lucide-react'

interface Props {
  icono: LucideIcon
  titulo: string
  descripcion: string
  // sin acción solo informa, para cuando el botón ya está a la vista en la página
  accion?: { texto: string; href: string } | { texto: string; onClick: () => void }
}

const CLASES_BOTON =
  'mt-5 inline-flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 text-white px-5 py-2.5 rounded-lg font-medium transition-colors text-sm'

// Lo que se muestra en una pantalla que todavía no tiene datos, en vez de
// tarjetas en Q0.00 y gráficas en blanco: qué va aquí, para qué sirve y un solo
// botón para empezar.
export default function EstadoVacio({ icono: Icono, titulo, descripcion, accion }: Props) {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl px-6 py-10 md:py-14 flex flex-col items-center text-center">
      <div className="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center mb-4">
        <Icono className="w-7 h-7 text-green-600 dark:text-green-400" aria-hidden />
      </div>
      <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">{titulo}</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-sm leading-relaxed">{descripcion}</p>
      {accion && ('href' in accion ? (
        <Link href={accion.href} className={CLASES_BOTON}>
          <Plus className="w-4 h-4" aria-hidden />
          {accion.texto}
        </Link>
      ) : (
        <button type="button" onClick={accion.onClick} className={CLASES_BOTON}>
          <Plus className="w-4 h-4" aria-hidden />
          {accion.texto}
        </button>
      ))}
    </div>
  )
}

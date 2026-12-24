'use client'

import { useTheme } from '@/context/ThemeContext'

// tema claro u oscuro. se aplica al elegirlo, sin boton de guardar
export default function PestanaApariencia() {
  const { tema, setTema } = useTheme()

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-5 md:p-6 space-y-6">
      <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Apariencia</h2>

      <div>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">Tema</p>
        <div className="flex gap-3">
          {[
            { id: 'claro',  label: 'Claro',  preview: 'bg-slate-100' },
            { id: 'oscuro', label: 'Oscuro', preview: 'bg-slate-800' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTema(t.id as 'claro' | 'oscuro')}
              className={`rounded-xl p-3 text-center border-2 transition-all flex-1 sm:flex-none sm:w-28 ${
                tema === t.id ? 'border-green-500' : 'border-slate-200 dark:border-slate-600'
              }`}
            >
              <div className={`w-full h-14 rounded-lg mb-2 ${t.preview}`} />
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">{t.label}</p>
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-3">El cambio se aplica de inmediato y se recuerda al volver.</p>
      </div>
    </div>
  )
}

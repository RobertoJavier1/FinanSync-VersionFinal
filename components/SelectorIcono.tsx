'use client'

import { ICONOS, type NombreIcono } from '@/lib/iconos'

// cuadricula para elegir el icono de un presupuesto o una meta. muestra los
// iconos en el orden de `opciones` (cada pantalla pone primero los suyos). los
// no elegidos van en gris; el elegido toma el color del formulario, con el
// mismo estilo tenue que tendra en la tarjeta
interface Props {
  opciones: readonly NombreIcono[]
  valor: string
  color: string
  onChange: (icono: NombreIcono) => void
}

export default function SelectorIcono({ opciones, valor, color, onChange }: Props) {
  return (
    <div className="flex gap-2 flex-wrap">
      {opciones.map((nombre) => {
        const { icono: Componente, etiqueta } = ICONOS[nombre]
        const activo = valor === nombre
        return (
          <button
            key={nombre}
            type="button"
            onClick={() => onChange(nombre)}
            aria-label={etiqueta}
            aria-pressed={activo}
            title={etiqueta}
            // 33 = 20% de opacidad del color elegido
            style={activo ? { backgroundColor: `${color}33`, color, boxShadow: `0 0 0 2px ${color}` } : undefined}
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
              activo
                ? ''
                : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-500 dark:text-slate-300'
            }`}
          >
            <Componente className="w-4 h-4" />
          </button>
        )
      })}
    </div>
  )
}

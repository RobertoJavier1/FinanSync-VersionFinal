'use client'

import { useFinanzas } from '@/context/FinanzasContext'

interface Props {
  montos: { etiqueta: string; monto: number }[] // ya en la moneda activa
  porcentaje: number // sin redondear, puede pasar de 100
}

// tarjeta verde con los totales y la barra de progreso general
export default function TarjetaResumen({ montos, porcentaje }: Props) {
  const { formatear } = useFinanzas()

  return (
    <div className="bg-green-600 text-white rounded-xl p-5 md:p-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 lg:gap-4 mb-5">
        {montos.map(({ etiqueta, monto }) => (
          <div key={etiqueta} className="tarjeta-monto flex items-baseline justify-between gap-2 lg:block">
            <p className="text-green-200 text-xs lg:mb-1">{etiqueta}</p>
            <p className="monto-tarjeta [--monto-max:1.125rem] lg:[--monto-max:1.5rem] text-right lg:text-left">{formatear(monto)}</p>
          </div>
        ))}
      </div>
      <div>
        <div className="flex justify-between text-xs text-green-200 mb-1.5">
          <span>Progreso General</span>
          <span>{porcentaje.toFixed(1)}%</span>
        </div>
        <div className="h-2 bg-green-500 rounded-full overflow-hidden">
          <div
            className="h-full bg-white rounded-full transition-all"
            style={{ width: `${Math.min(porcentaje, 100)}%` }}
          />
        </div>
      </div>
    </div>
  )
}

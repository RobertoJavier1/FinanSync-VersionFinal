'use client'

import { useEffect, useRef } from 'react'

// lo que se puede enfocar con Tab dentro de la ventana
const ENFOCABLES = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'

interface Props {
  // nombre de la ventana para el lector de pantalla: el id de su titulo o, si
  // no tiene uno visible, el texto
  idTitulo?: string
  etiqueta?: string
  // se llama con Escape. la pagina decide si cierra la ventana o cancela solo algo
  onCerrar: () => void
  onClick?: (e: React.MouseEvent) => void
  className?: string
  children: React.ReactNode
}

// panel de una ventana (modal) propia de una pagina: Metas, Presupuestos y la
// imagen de la factura. pone lo que necesita el lector de pantalla y el
// teclado; el fondo oscuro y el diseño los pone cada pagina. solo se monta
// mientras la ventana esta abierta. las confirmaciones de borrar tienen la suya
// en context/ConfirmContext.tsx
export default function Ventana({ idTitulo, etiqueta, onCerrar, onClick, className = '', children }: Props) {
  const panel = useRef<HTMLDivElement>(null)

  // el foco entra a la ventana al abrirla y al cerrarla regresa a donde estaba,
  // casi siempre el boton que la abrio
  useEffect(() => {
    const anterior = document.activeElement
    panel.current?.focus()
    return () => {
      if (anterior instanceof HTMLElement) anterior.focus()
    }
  }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onCerrar()
      if (e.key !== 'Tab' || !panel.current) return

      // Tab da la vuelta dentro de la ventana en vez de pasar a la pagina de atras
      const elementos = panel.current.querySelectorAll<HTMLElement>(ENFOCABLES)
      const primero = elementos[0]
      const ultimo = elementos[elementos.length - 1]
      const actual = document.activeElement
      const fuera = !panel.current.contains(actual)
      if (e.shiftKey && (fuera || actual === primero || actual === panel.current)) {
        e.preventDefault()
        ultimo?.focus()
      } else if (!e.shiftKey && (fuera || actual === ultimo)) {
        e.preventDefault()
        primero?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCerrar])

  return (
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-labelledby={idTitulo}
      aria-label={etiqueta}
      tabIndex={-1}
      onClick={onClick}
      className={`outline-none ${className}`}
    >
      {children}
    </div>
  )
}

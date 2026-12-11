// Iconos de presupuestos y metas (lucide-react).
//
// Reemplazan al selector de emojis (emoji-mart): son pocos, se ven igual en
// todos los dispositivos y combinan con el resto de la interfaz. En la base
// (presupuestos.icono y metas.icono, columnas text) se guarda el nombre del
// icono, por ejemplo 'casa'.
//
// Los registros creados antes guardan un emoji. No se migran: EMOJI_A_ICONO
// traduce cada emoji de las sugerencias viejas a su icono al mostrarlo, y un
// emoji que no esta en la tabla (elegido con el selector completo) se muestra
// tal cual. Ver components/Icono.tsx.
import {
  Car, ClipboardList, Clapperboard, Gift, GraduationCap, HeartPulse, Home, Laptop,
  Lightbulb, PiggyBank, Plane, Shirt, ShoppingBag, Star, Target, Utensils,
  type LucideIcon,
} from 'lucide-react'

export const ICONOS = {
  casa: { icono: Home, etiqueta: 'Casa' },
  comida: { icono: Utensils, etiqueta: 'Comida' },
  auto: { icono: Car, etiqueta: 'Transporte' },
  compras: { icono: ShoppingBag, etiqueta: 'Compras' },
  ropa: { icono: Shirt, etiqueta: 'Ropa' },
  entretenimiento: { icono: Clapperboard, etiqueta: 'Entretenimiento' },
  salud: { icono: HeartPulse, etiqueta: 'Salud' },
  educacion: { icono: GraduationCap, etiqueta: 'Educación' },
  servicios: { icono: Lightbulb, etiqueta: 'Servicios' },
  viaje: { icono: Plane, etiqueta: 'Viaje' },
  tecnologia: { icono: Laptop, etiqueta: 'Tecnología' },
  regalo: { icono: Gift, etiqueta: 'Regalo' },
  ahorro: { icono: PiggyBank, etiqueta: 'Ahorro' },
  meta: { icono: Target, etiqueta: 'Meta' },
  estrella: { icono: Star, etiqueta: 'Favorito' },
  general: { icono: ClipboardList, etiqueta: 'General' },
} satisfies Record<string, { icono: LucideIcon; etiqueta: string }>

export type NombreIcono = keyof typeof ICONOS

// emojis que ofrecian las sugerencias anteriores (ICONOS_META e
// ICONOS_PRESUPUESTO) y los defaults de las columnas ('🎯' y '📋' en 0001)
const EMOJI_A_ICONO: Record<string, NombreIcono> = {
  '🏠': 'casa',
  '🍽️': 'comida',
  '🚗': 'auto',
  '🛍️': 'compras',
  '🎬': 'entretenimiento',
  '💊': 'salud',
  '📚': 'educacion',
  '🎓': 'educacion',
  '💡': 'servicios',
  '✈️': 'viaje',
  '🏖️': 'viaje',
  '💻': 'tecnologia',
  '💍': 'regalo',
  '🐷': 'ahorro',
  '🎯': 'meta',
  '⭐': 'estrella',
  '📋': 'general',
}

/** Icono de lucide para un valor guardado, o null si es un emoji sin equivalente. */
export function iconoDe(valor: string): LucideIcon | null {
  const nombre = valor in ICONOS ? (valor as NombreIcono) : EMOJI_A_ICONO[valor]
  return nombre ? ICONOS[nombre].icono : null
}

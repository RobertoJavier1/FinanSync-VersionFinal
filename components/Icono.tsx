import { iconoDe } from '@/lib/iconos'

// dibuja el icono guardado de un presupuesto o una meta. acepta el nombre
// nuevo ('casa') y tambien los emojis de antes (ver lib/iconos.ts); un emoji
// sin equivalente se muestra como texto
interface Props {
  valor: string
  className?: string
  color?: string
}

export default function Icono({ valor, className = 'w-4 h-4', color }: Props) {
  const Componente = iconoDe(valor)
  if (!Componente) return <span aria-hidden="true">{valor}</span>
  return <Componente className={className} style={color ? { color } : undefined} aria-hidden="true" />
}

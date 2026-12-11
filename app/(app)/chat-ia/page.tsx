import { redirect } from 'next/navigation'

// Chat IA ahora es una pestaña de la página Asistente; la ruta vieja se conserva
// para no romper enlaces guardados
export default function ChatIARedirect() {
  redirect('/asistente?tab=chat')
}

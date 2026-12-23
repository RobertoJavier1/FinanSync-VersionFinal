'use client'

import { useState } from 'react'
import { useFinanzas } from '@/context/FinanzasContext'

// estado de "+ Nueva categoría": agrega una categoria escrita a mano sin salir
// del formulario ni pasar por Configuracion. lo que se ve esta en
// components/NuevaCategoria.tsx; va aparte para que la pagina pueda saber si la
// fila esta abierta y cancelarla, por ejemplo con Escape.
//
// alElegir recibe el nombre cuando se agrega, para dejarla seleccionada
export function useNuevaCategoria(alElegir: (nombre: string) => void) {
  const { finanzas, guardar } = useFinanzas()
  const [abierta, setAbierta] = useState(false)
  const [nombre, setNombre] = useState('')
  const [agregando, setAgregando] = useState(false)
  const [error, setError] = useState('')

  function abrir() {
    setAbierta(true)
  }

  function cancelar() {
    setAbierta(false)
    setNombre('')
    setError('')
  }

  function elegir(categoria: string) {
    alElegir(categoria)
    setAbierta(false)
    setNombre('')
  }

  async function agregar() {
    const limpio = nombre.trim()
    if (!limpio) return
    setError('')

    // ya existe: solo la selecciona, no hace falta llamar a guardar()
    if (finanzas.categorias.includes(limpio)) {
      elegir(limpio)
      return
    }

    setAgregando(true)
    try {
      await guardar({ moneda: finanzas.moneda, categorias: [...finanzas.categorias, limpio] })
      elegir(limpio)
    } catch {
      setError('No se pudo agregar la categoría')
    } finally {
      setAgregando(false)
    }
  }

  return { abierta, nombre, setNombre, agregando, error, abrir, cancelar, agregar }
}

export type EstadoNuevaCategoria = ReturnType<typeof useNuevaCategoria>

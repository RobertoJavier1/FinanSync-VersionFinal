'use client'
//hooks para las transacciones de un usuario
//
// ninguno descarga el historial completo: la lista es siempre de un mes, y el
// saldo total y el gasto por categoria llegan ya sumados desde Postgres. todas las
// llaves empiezan con ['transacciones', userId] para que invalidar ese prefijo
// (al borrar o editar) refresque tambien esos totales
import { useQuery } from '@tanstack/react-query'
import { getTransaccionesPorMes } from '@/lib/transacciones'
import { getGastoPorCategoria, getSaldoTotal } from '@/lib/reportes'

// trae solo las transacciones del mes/anio indicado, en vez del historial completo
export function useTransaccionesPorMes(userId: string | undefined, mes: number, anio: number) {
  return useQuery({
    queryKey: ['transacciones', userId, mes, anio],
    queryFn: () => getTransaccionesPorMes(userId!, mes, anio),
    enabled: !!userId,
  })
}

// totales de todo el historial por tipo y moneda (para el Saldo Total);
// se convierten y suman con sumarPorTipo de lib/resumenes
export function useSaldoTotal(userId: string | undefined) {
  return useQuery({
    queryKey: ['transacciones', userId, 'saldo-total'],
    queryFn: () => getSaldoTotal(),
    enabled: !!userId, // no ejecuta la consulta hasta que haya un usuario logueado
  })
}

// gasto del mes por categoria y moneda (para el avance de los presupuestos);
// se cruza con los presupuestos con progresoPresupuestos de lib/progreso
export function useGastoPorCategoria(userId: string | undefined, mes: number, anio: number) {
  return useQuery({
    queryKey: ['transacciones', userId, 'por-categoria', mes, anio],
    queryFn: () => getGastoPorCategoria(mes, anio),
    enabled: !!userId,
  })
}

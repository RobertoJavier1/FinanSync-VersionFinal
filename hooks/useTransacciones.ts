'use client'
//hooks para las transacciones de un usuario
//
// ninguno descarga el historial completo: la lista es siempre de un mes, y el
// saldo total y la serie de 6 meses llegan ya sumados desde Postgres. todas las
// llaves empiezan con ['transacciones', userId] para que invalidar ese prefijo
// (al borrar o editar) refresque tambien el saldo y las graficas
import { useQuery } from '@tanstack/react-query'
import { getTransaccionesPorMes } from '@/lib/transacciones'
import { getComparativaMensual, getSaldoTotal } from '@/lib/reportes'
import { mesesAPedir } from '@/lib/resumenes'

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

// totales por mes, tipo y moneda de los ultimos `meses` meses (para las graficas);
// se arman con serieMensual de lib/resumenes, que descarta el mes extra
export function useTotalesPorMes(userId: string | undefined, meses: number) {
  return useQuery({
    queryKey: ['transacciones', userId, 'por-mes', meses],
    queryFn: () => getComparativaMensual(mesesAPedir(meses)),
    enabled: !!userId,
  })
}

-- ---------------------------------------------------------------------------
-- 0008 — Saldo total sin descargar el historial
--
-- El Panel mostraba el saldo total sumando en el navegador todas las
-- transacciones del usuario, desde que creó la cuenta. Esa descarga crece cada
-- mes. Esta función devuelve el mismo total ya sumado en Postgres: a lo mucho
-- 2 filas por moneda (ingresos y gastos), sin importar cuántas transacciones
-- haya.
--
-- Igual que las funciones de 0003_reportes.sql:
--   - security invoker + auth.uid(): las políticas de RLS de `transacciones`
--     siguen aplicando, y no se recibe el id del usuario como parámetro.
--   - los montos vienen separados por moneda_origen; la conversión a la
--     moneda activa del usuario se hace en el cliente (lib/resumenes.ts).
--
-- La gráfica de 6 meses no necesita función nueva: usa
-- reporte_comparativa_mensual de 0003.
-- ---------------------------------------------------------------------------
create or replace function public.resumen_saldo_total()
returns table (
  tipo          public.tipo_transaccion,
  moneda_origen text,
  total         numeric
)
language sql
security invoker
stable
as $$
  select
    t.tipo,
    t.moneda_origen,
    sum(t.monto) as total
  from public.transacciones t
  where t.id_usuario = auth.uid()
  group by t.tipo, t.moneda_origen;
$$;

-- solo usuarios con sesión pueden llamarla, nunca un visitante anónimo
revoke all on function public.resumen_saldo_total() from public, anon;
grant execute on function public.resumen_saldo_total() to authenticated;

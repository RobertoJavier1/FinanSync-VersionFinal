-- ---------------------------------------------------------------------------
-- 0010 — Gasto del mes por categoría
--
-- Cuánto se ha gastado de cada presupuesto se calculaba en el navegador, por
-- separado en tres pantallas (Presupuestos, Chat y Perspectivas), sumando las
-- transacciones del mes. Esta función devuelve esa suma ya hecha, para que las
-- tres usen el mismo número.
--
-- Agrupa por id_categoria, la misma llave que usa `presupuestos`, y no por el
-- nombre. Los gastos sin categoría no se incluyen: ningún presupuesto los cubre.
--
-- Igual que las funciones de 0003 y 0008:
--   - security invoker + auth.uid(): las políticas de RLS de `transacciones`
--     siguen aplicando, y no se recibe el id del usuario como parámetro.
--   - los montos vienen separados por moneda_origen; la conversión a la moneda
--     activa del usuario se hace en lib/, porque las tasas no están en la base.
-- ---------------------------------------------------------------------------
create or replace function public.gasto_por_categoria(p_anio int, p_mes int)
returns table (
  id_categoria  uuid,
  moneda_origen text,
  total         numeric
)
language sql
security invoker
stable
as $$
  select
    t.id_categoria,
    t.moneda_origen,
    sum(t.monto) as total
  from public.transacciones t
  where t.id_usuario = auth.uid()
    and t.tipo = 'expense'
    and t.id_categoria is not null
    -- rango [inicio, fin) para usar el índice (id_usuario, fecha)
    and t.fecha >= make_date(p_anio, p_mes, 1)
    and t.fecha <  (make_date(p_anio, p_mes, 1) + interval '1 month')::date
  group by t.id_categoria, t.moneda_origen;
$$;

-- solo usuarios con sesión pueden llamarla, nunca un visitante anónimo
revoke all on function public.gasto_por_categoria(int, int) from public, anon;
grant execute on function public.gasto_por_categoria(int, int) to authenticated;

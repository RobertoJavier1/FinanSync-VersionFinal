-- ---------------------------------------------------------------------------
-- 0013 — Estado de cuenta mensual separado por moneda
--
-- estado_cuenta_mensual (0004) suma los montos sin mirar moneda_origen: a quien
-- tiene movimientos en dos monedas le suma Q100 + $100 como 200, y el correo
-- muestra ese total en su moneda actual.
--
-- Esta función devuelve los mismos datos, pero cada monto con su moneda. La
-- conversión se hace en lib/, igual que en 0008 y 0010, porque las tasas de
-- cambio no están en la base.
--
-- Es una función nueva y no un cambio a la de 0004 para no romper la versión
-- desplegada, que sigue usando la anterior hasta el próximo despliegue.
--
-- Igual que las de 0004, recibe el id del usuario y es security definer (el job
-- corre sin sesión), así que solo service_role puede ejecutarla.
-- ---------------------------------------------------------------------------
create or replace function public.estado_cuenta_por_moneda(
  p_user_id uuid,
  p_anio    int,
  p_mes     int
)
returns json
language sql
security definer
stable
set search_path = public
as $$
  with movimientos as (
    select t.id_categoria, t.tipo, t.moneda_origen, t.monto
    from public.transacciones t
    where t.id_usuario = p_user_id
      -- rango [inicio, fin) para usar el índice (id_usuario, fecha)
      and t.fecha >= make_date(p_anio, p_mes, 1)
      and t.fecha <  (make_date(p_anio, p_mes, 1) + interval '1 month')::date
  ),
  -- ingresos y gastos del mes, una fila por tipo y moneda
  totales as (
    select tipo, moneda_origen, sum(monto) as total
    from movimientos
    group by tipo, moneda_origen
  ),
  -- gasto por categoría y moneda. Sirve para la tabla de gastos y para el
  -- avance de los presupuestos, que se cruza por id_categoria. Sin categoría,
  -- id_categoria y categoria van en null
  gastos as (
    select m.id_categoria, c.nombre as categoria, m.moneda_origen, sum(m.monto) as total
    from movimientos m
    left join public.categorias c on c.id_categoria = m.id_categoria
    where m.tipo = 'expense'
    group by m.id_categoria, c.nombre, m.moneda_origen
  ),
  presupuestos_mes as (
    select pr.id_categoria, c.nombre as categoria, pr.limite_mensual, pr.moneda_origen
    from public.presupuestos pr
    join public.categorias c on c.id_categoria = pr.id_categoria
    where pr.id_usuario = p_user_id
      and pr.anio = p_anio
      and pr.mes  = p_mes
  ),
  metas_usuario as (
    select nombre, objetivo, monto_actual, moneda_origen, fecha_limite
    from public.metas
    where id_usuario = p_user_id
  )
  select json_build_object(
    'anio',         p_anio,
    'mes',          p_mes,
    'movimientos',  (select count(*) from movimientos),
    'totales',      coalesce((
                      select json_agg(json_build_object(
                        'tipo', tipo, 'monedaOrigen', moneda_origen, 'total', total))
                      from totales
                    ), '[]'::json),
    'gastos',       coalesce((
                      select json_agg(json_build_object(
                        'idCategoria', id_categoria, 'categoria', categoria,
                        'monedaOrigen', moneda_origen, 'total', total))
                      from gastos
                    ), '[]'::json),
    'presupuestos', coalesce((
                      select json_agg(json_build_object(
                        'idCategoria', id_categoria, 'categoria', categoria,
                        'limite', limite_mensual, 'monedaOrigen', moneda_origen)
                        order by categoria)
                      from presupuestos_mes
                    ), '[]'::json),
    'metas',        coalesce((
                      select json_agg(json_build_object(
                        'nombre', nombre, 'objetivo', objetivo, 'actual', monto_actual,
                        'monedaOrigen', moneda_origen, 'fechaLimite', fecha_limite)
                        order by nombre)
                      from metas_usuario
                    ), '[]'::json)
  )
$$;

-- PUBLIC incluido: Postgres le da EXECUTE a toda función nueva
revoke all on function public.estado_cuenta_por_moneda(uuid, int, int) from public, anon, authenticated;
grant execute on function public.estado_cuenta_por_moneda(uuid, int, int) to service_role;

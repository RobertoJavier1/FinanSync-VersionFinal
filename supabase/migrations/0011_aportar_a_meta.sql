-- ---------------------------------------------------------------------------
-- 0011 — Aportar a una meta en un solo paso
--
-- Un aporte son dos cambios: sube el monto de la meta y se registra un gasto en
-- la categoría Ahorro. El navegador los hacía por separado, con dos problemas:
--   - si el segundo fallaba, la meta subía pero el gasto no quedaba registrado.
--   - el monto nuevo lo calculaba el navegador, así que dos aportes desde dos
--     pestañas podían pisarse y perder uno.
--
-- Esta función hace los dos cambios juntos: o se guardan ambos o ninguno. La
-- fila de la meta queda bloqueada mientras tanto, y un segundo aporte espera y
-- suma sobre el monto ya actualizado.
--
-- Las tasas de cambio no están en la base, así que el monto llega dos veces:
--   p_monto, p_moneda  lo que escribió el usuario; así se guarda el gasto
--   p_monto_meta       el mismo monto convertido a la moneda de la meta
-- p_fecha es el día del usuario: el de Postgres es UTC, y después de las 18:00
-- de Guatemala ya sería mañana.
--
-- Que el aporte no pase del saldo disponible del mes se revisa en la página,
-- porque también depende de las tasas.
--
-- security invoker: las políticas de RLS siguen aplicando, nadie puede aportar
-- a la meta de otro usuario. Devuelve el monto ahorrado después del aporte.
-- ---------------------------------------------------------------------------
create or replace function public.aportar_a_meta(
  p_id_meta    uuid,
  p_monto      numeric,
  p_moneda     text,
  p_monto_meta numeric,
  p_fecha      date
)
returns numeric
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid          uuid := auth.uid();
  v_monto        numeric := round(p_monto, 2);
  v_monto_meta   numeric := round(p_monto_meta, 2);
  v_meta         public.metas%rowtype;
  v_tolerancia   numeric := 0;
  v_restante     numeric;
  v_nuevo        numeric;
  v_id_categoria uuid;
begin
  if v_uid is null then
    raise exception 'No hay sesión activa';
  end if;

  if p_moneda is null or p_fecha is null
     or v_monto is null or v_monto <= 0
     or v_monto_meta is null or v_monto_meta <= 0 then
    raise exception 'El aporte no es válido';
  end if;

  -- for update: bloquea la meta hasta que termine este aporte
  select m.* into v_meta
  from public.metas m
  where m.id_meta = p_id_meta and m.id_usuario = v_uid
  for update;

  if not found then
    raise exception 'La meta ya no existe';
  end if;

  v_restante := v_meta.objetivo - v_meta.monto_actual;
  if v_restante <= 0 then
    raise exception 'Esta meta ya está completa';
  end if;

  -- con monedas distintas, redondear a centavos hace que el aporte que completa
  -- la meta no caiga exacto en el objetivo: se acepta la diferencia de un
  -- centavo de la moneda del usuario. con la misma moneda no hay diferencia
  if p_moneda <> v_meta.moneda_origen then
    v_tolerancia := 0.01 * v_monto_meta / v_monto + 0.01;
  end if;

  if v_monto_meta > v_restante + v_tolerancia then
    raise exception 'El aporte es mayor que lo que falta para completar la meta';
  end if;

  if v_restante - v_monto_meta <= v_tolerancia then
    v_nuevo := v_meta.objetivo;
  else
    v_nuevo := v_meta.monto_actual + v_monto_meta;
  end if;

  update public.metas
  set monto_actual = v_nuevo
  where id_meta = p_id_meta and id_usuario = v_uid;

  -- la categoría Ahorro puede no existir si el usuario la borró
  insert into public.categorias (id_usuario, nombre)
  values (v_uid, 'Ahorro')
  on conflict (id_usuario, nombre) do nothing;

  select c.id_categoria into v_id_categoria
  from public.categorias c
  where c.id_usuario = v_uid and c.nombre = 'Ahorro';

  insert into public.transacciones
    (id_usuario, id_categoria, descripcion, fecha, monto, tipo, moneda_origen)
  values
    (v_uid, v_id_categoria, 'Aporte a la meta ' || v_meta.nombre, p_fecha, v_monto, 'expense', p_moneda);

  return v_nuevo;
end;
$$;

-- solo usuarios con sesión pueden llamarla, nunca un visitante anónimo
revoke all on function public.aportar_a_meta(uuid, numeric, text, numeric, date) from public, anon;
grant execute on function public.aportar_a_meta(uuid, numeric, text, numeric, date) to authenticated;

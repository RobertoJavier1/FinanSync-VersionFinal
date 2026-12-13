-- ---------------------------------------------------------------------------
-- 0009 — Límite diario de Perspectivas IA y último análisis guardado
--
-- Cada análisis de Perspectivas es una llamada a Vertex AI. Hasta ahora el
-- resultado solo vivía en la memoria del navegador: recargar la página o volver
-- a entrar generaba uno nuevo, así que bastaba con recargar para gastar cuota.
--
-- 1. perspectivas_guardadas: el último análisis de cada usuario, con la
--    "huella" (hash) de los datos con los que se generó. Si los datos no
--    cambiaron, la ruta devuelve el guardado y no llama a Vertex ni gasta cupo.
-- 2. uso_ia acepta el tipo 'perspectivas', y consumir_uso_ia le pone un límite
--    de 5 análisis nuevos por usuario por día (día de Guatemala, como 0007).
--    Al llegar al límite, la ruta sigue mostrando el último análisis guardado.
-- ---------------------------------------------------------------------------

-- 1. último análisis por usuario --------------------------------------------
create table public.perspectivas_guardadas (
  id_usuario   uuid primary key references public.usuarios (id_usuario) on delete cascade,
  huella       text        not null,
  perspectivas jsonb       not null,
  generado_en  timestamptz not null default now()
);

comment on table public.perspectivas_guardadas is
  'Último análisis de Perspectivas IA de cada usuario y la huella de los datos con que se generó. Lo escribe /api/perspectivas.';

alter table public.perspectivas_guardadas enable row level security;

-- la ruta escribe con la sesión del usuario: cada quien solo ve y escribe la
-- suya. lo peor que puede hacer alguien escribiendo a mano es cambiar su propio
-- análisis, que solo ve él
create policy "perspectivas_guardadas: leer la propia"
  on public.perspectivas_guardadas for select
  to authenticated
  using (id_usuario = auth.uid());

create policy "perspectivas_guardadas: crear la propia"
  on public.perspectivas_guardadas for insert
  to authenticated
  with check (id_usuario = auth.uid());

create policy "perspectivas_guardadas: actualizar la propia"
  on public.perspectivas_guardadas for update
  to authenticated
  using (id_usuario = auth.uid())
  with check (id_usuario = auth.uid());

grant select, insert, update on table public.perspectivas_guardadas to authenticated;

-- 2. límite diario ----------------------------------------------------------
alter table public.uso_ia drop constraint uso_ia_tipo_check;
alter table public.uso_ia add constraint uso_ia_tipo_check
  check (tipo in ('chat', 'factura', 'perspectivas'));

-- misma función de 0007 con el tipo nuevo; lo demás no cambia
create or replace function public.consumir_uso_ia(p_tipo text)
returns table (permitido boolean, usados int, limite int)
language plpgsql
security definer
set search_path = public
as $$
declare
  uid    uuid := auth.uid();
  hoy    date := (now() at time zone 'America/Guatemala')::date;
  tope   int;
  actual int;
begin
  if uid is null then
    raise exception 'No hay sesión activa';
  end if;

  tope := case p_tipo
    when 'chat'         then 20
    when 'factura'      then 10
    when 'perspectivas' then 5
  end;
  if tope is null then
    raise exception 'Tipo de uso de IA desconocido: %', p_tipo;
  end if;

  insert into public.uso_ia as u (id_usuario, fecha, tipo, cantidad)
  values (uid, hoy, p_tipo, 1)
  on conflict (id_usuario, fecha, tipo)
    do update set cantidad = u.cantidad + 1
    where u.cantidad < tope
  returning u.cantidad into actual;

  if actual is null then
    -- no se sumó: ya estaba en el límite
    return query select false, tope, tope;
  else
    return query select true, actual, tope;
  end if;
end;
$$;

-- create or replace conserva los permisos de 0007; se repiten por claridad
revoke all on function public.consumir_uso_ia(text) from public, anon;
grant execute on function public.consumir_uso_ia(text) to authenticated;

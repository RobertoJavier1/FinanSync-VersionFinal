-- ---------------------------------------------------------------------------
-- 0007 — Límites diarios de IA por usuario
--
-- Cada mensaje del Chat IA y cada factura analizada llaman a Vertex AI (y las
-- facturas también a Vision), y los dos se cobran por uso. Sin un límite, un
-- solo usuario —o una sesión robada con un script— puede gastar el crédito de
-- todos. Límites por usuario y por día:
--
--   chat     20 mensajes
--   factura  10 análisis
--
-- El día es el de Guatemala: el contador vuelve a cero a medianoche hora local,
-- no a las 18:00 que sería medianoche en UTC.
--
-- Los límites están escritos en la función y no se reciben como parámetro: la
-- función se puede llamar desde el navegador con la llave pública, así que si
-- el límite fuera un argumento cualquiera podría mandar uno más alto.
-- ---------------------------------------------------------------------------

create table public.uso_ia (
  id_usuario uuid not null references public.usuarios (id_usuario) on delete cascade,
  fecha      date not null,
  tipo       text not null check (tipo in ('chat', 'factura')),
  cantidad   int  not null default 0 check (cantidad >= 0),
  primary key (id_usuario, fecha, tipo)
);

comment on table public.uso_ia is
  'Cuántas llamadas de IA hizo cada usuario por día (fecha de Guatemala). La escribe solo consumir_uso_ia().';

alter table public.uso_ia enable row level security;

-- el usuario puede ver su propio consumo (por si la interfaz lo muestra), pero
-- no escribirlo: no hay políticas de insert/update/delete, así que la única
-- forma de sumar es la función de abajo
create policy "uso_ia: leer el propio"
  on public.uso_ia for select
  to authenticated
  using (id_usuario = auth.uid());

grant select on table public.uso_ia to authenticated;

-- ---------------------------------------------------------------------------
-- consumir_uso_ia(tipo): suma 1 al contador de hoy si todavía hay cupo.
--
-- Revisar y sumar ocurre en una sola sentencia (insert ... on conflict ...
-- where cantidad < limite), así que dos peticiones al mismo tiempo no pueden
-- pasar las dos con el último cupo: la fila queda bloqueada mientras una suma.
--
-- Devuelve si se permitió, cuántas lleva hoy y el límite. Si ya no hay cupo
-- no suma nada.
--
-- security definer porque el usuario no tiene permiso de escribir en uso_ia.
-- ---------------------------------------------------------------------------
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
    when 'chat'    then 20
    when 'factura' then 10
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

-- que solo la pueda llamar alguien con sesión, nunca un visitante anónimo
revoke all on function public.consumir_uso_ia(text) from public, anon;
grant execute on function public.consumir_uso_ia(text) to authenticated;

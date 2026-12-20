-- ---------------------------------------------------------------------------
-- 0012 — Cerrar las funciones del estado de cuenta mensual
--
-- 0004 les quitó el permiso a anon y authenticated, pero no a PUBLIC. Postgres
-- le da EXECUTE a PUBLIC al crear una función, y todos los roles lo heredan,
-- así que cualquiera con la anon key (que es pública) podía ejecutarlas. Como
-- son security definer, RLS no las filtra: una devuelve nombre y correo de los
-- usuarios, y la otra el resumen financiero del usuario que se le pida.
--
-- Solo service_role debe ejecutarlas: las usa el job mensual en el servidor.
-- No cambia datos ni depende de 0006–0011; se puede correr más de una vez.
-- ---------------------------------------------------------------------------

revoke all on function public.usuarios_reporte_mensual() from public, anon, authenticated;
revoke all on function public.estado_cuenta_mensual(uuid, int, int) from public, anon, authenticated;

grant execute on function public.usuarios_reporte_mensual() to service_role;
grant execute on function public.estado_cuenta_mensual(uuid, int, int) to service_role;

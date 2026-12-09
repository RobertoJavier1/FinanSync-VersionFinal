-- ---------------------------------------------------------------------------
-- 0005 — Permisos de tabla para los roles de la API
--
-- Según cómo se configure el proyecto de Supabase al crearlo (la opción de
-- exponer automáticamente las tablas nuevas en la Data API), las tablas
-- creadas por SQL pueden quedar sin SELECT/INSERT/UPDATE/DELETE para los roles
-- de la API. Pasó en finansync-dev y no en producción. Sin esos permisos la
-- app no puede leer las tablas aunque las políticas RLS lo permitan (las
-- políticas filtran filas, pero el rol necesita primero el permiso sobre la
-- tabla).
--
-- Esta migración da los permisos de forma explícita para que el esquema no
-- dependa de esa opción (producción ya los tenía; allí no cambia nada).
--
-- Solo se dan a authenticated: la app consulta las tablas siempre con sesión
-- iniciada, y el registro crea la fila de usuarios con el trigger
-- handle_new_user (security definer), no desde el cliente. Las políticas RLS
-- de 0001 siguen limitando cada fila a su dueño.
-- ---------------------------------------------------------------------------

grant usage on schema public to authenticated;

grant select, insert, update, delete on table
  public.usuarios,
  public.categorias,
  public.transacciones,
  public.presupuestos,
  public.metas
to authenticated;

-- el job del estado de cuenta mensual (service_role) solo usa las dos
-- funciones security definer de 0004; se dejan explícitas por la misma razón
grant execute on function public.usuarios_reporte_mensual() to service_role;
grant execute on function public.estado_cuenta_mensual(uuid, int, int) to service_role;

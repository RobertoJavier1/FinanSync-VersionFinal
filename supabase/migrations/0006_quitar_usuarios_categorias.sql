-- ---------------------------------------------------------------------------
-- 0006 — Quitar la columna duplicada usuarios.categorias
--
-- 0001 guardaba los nombres de las categorías dos veces: en la tabla
-- `categorias` (la fuente de la verdad, referenciada por llave foránea desde
-- transacciones y presupuestos) y como arreglo en usuarios.categorias, copia
-- que mantenían dos triggers para que coincidiera con el diagrama.
--
-- La app nunca lee ese arreglo: las categorías salen de la tabla `categorias`
-- (lib/categorias.ts), y ninguna función SQL de 0003 ni 0004 lo usa. La copia
-- solo agregaba trabajo en cada cambio de categoría y en cada update de
-- `usuarios` (incluido cambiar la moneda o las notificaciones), así que se
-- quitan los dos triggers, sus funciones y la columna.
--
-- 0001 no se edita porque ya se aplicó en producción: en una base nueva se
-- corren 0001 a 0006 en orden y el resultado es el mismo.
-- ---------------------------------------------------------------------------

begin;

-- primero los triggers, porque dependen de las funciones
drop trigger if exists categorias_sincronizar on public.categorias;
drop trigger if exists usuarios_categorias_solo_lectura on public.usuarios;

drop function if exists public.sincronizar_categorias_usuario();
drop function if exists public.usuarios_categorias_solo_lectura();

alter table public.usuarios drop column if exists categorias;

commit;

-- ---------------------------------------------------------------------------
-- 0014 — Los montos deben ser mayores que 0
--
-- transacciones no tenía ninguna regla: con el cliente de Supabase se podía
-- guardar un 0 o un negativo, y un gasto negativo se sumaría como si fuera un
-- ingreso. El signo no hace falta: si es ingreso o gasto lo dice `tipo`.
--
-- presupuestos y metas ya rechazan negativos (0001), pero aceptaban 0, y un
-- límite o un objetivo de 0 no tiene avance que calcular.
--
-- metas.monto_actual no cambia: una meta nueva empieza con 0 ahorrado.
--
-- Falla si ya hay filas que no cumplen. Para revisarlo antes:
--   select
--     (select count(*) from public.transacciones where monto <= 0),
--     (select count(*) from public.presupuestos where limite_mensual <= 0),
--     (select count(*) from public.metas where objetivo <= 0);
-- ---------------------------------------------------------------------------
alter table public.transacciones
  add constraint transacciones_monto_positivo check (monto > 0);

-- el valor por defecto era 0, que ya no es válido: ahora hay que mandarlo siempre
alter table public.presupuestos
  alter column limite_mensual drop default,
  add constraint presupuestos_limite_positivo check (limite_mensual > 0);

alter table public.metas
  alter column objetivo drop default,
  add constraint metas_objetivo_positivo check (objetivo > 0);

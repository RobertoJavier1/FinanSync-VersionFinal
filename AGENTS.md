# AGENTS.md

Reglas para cualquier agente de código que trabaje en este repositorio. Son el contrato de cada PR; el plan de producto vigente es "FinanSync — Plan de producto ajustado (dic 2026 – jun 2027)".

## Reglas

1. **No instalar dependencias** nuevas en `package.json` sin aprobación explícita de los developers. Quitar dependencias sin uso sí está permitido si la tarea lo pide.
2. **No duplicar cálculos financieros en componentes React.** Toda suma de presupuestos, metas o "Puedes gastar hoy" vive en Postgres (funciones SQL) o en `lib/` respaldada por tests, nunca repetida en cada pantalla.
3. **No tocar el Supabase de producción.** Migraciones y pruebas corren contra el proyecto de Supabase de desarrollo. Mientras ese proyecto no exista, no ejecutar migraciones, borrados ni escrituras de prueba sin aprobación explícita: hoy local y producción comparten la misma base.
4. **Validar defensivamente las respuestas de Vertex AI.** No acceder directo a `data.candidates[0].content.parts[0].text` sin verificar que cada nivel exista; si falta, responder con error controlado.
5. **No construir fuera de la fase activa.** Nada de temas de color, tono del asistente, scraping de tiendas, compra inteligente, calculadora de cuotas ni app Android mientras no se llegue a la fase que los incluye (Android solo si la beta cumple la compuerta de retención).

## Cada tarea o PR

- Una funcionalidad por rama y por PR.
- Parte de una especificación corta: objetivo, cambios en Postgres, contrato de API, archivos a tocar y casos borde.
- Tiene un criterio de terminado verificable (tests concretos y prueba real en desarrollo).
- Antes del merge deben pasar sin error:

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

(`npm test` con Vitest se agrega en la Fase 0; hasta entonces, los otros tres.)

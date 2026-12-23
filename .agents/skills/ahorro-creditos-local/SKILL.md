---
name: ahorro-creditos-local
description: Reduce el consumo de tokens y créditos evitando bucles de prueba y error, reintentos repetidos y cambios innecesarios cuando el usuario ya cuenta con un servidor local para probar y valida manualmente antes de subir a GitHub o Railway.
---

# Reglas de ahorro de créditos y trabajo en local

Sigue estas reglas estrictas en cada tarea de código:

1. **Plan corto antes de editar:**
   - Indica en máximo 4 líneas qué archivos vas a tocar y cuál es el cambio exacto.
   - No leas archivos completos si ya sabes la línea o función; usa búsquedas puntuales y lee solo los fragmentos relevantes.

2. **Prohibido entrar en bucles de prueba y error:**
   - Si un comando, build o test falla por la misma causa **2 veces seguidas**, **detente de inmediato**.
   - No lances 5 variantes a ciegas ni reescribas archivos grandes desde cero sin preguntar.
   - Resume el error exacto en 3 líneas, muestra la causa probable y da **como máximo 2 opciones** para que el usuario decida.

3. **Respeta el flujo de servidor local:**
   - Asume que el usuario ya tiene su servidor local corriendo para inspeccionar los cambios visualmente.
   - No arranques servidores en segundo plano ni ejecutes comandos de despliegue a GitHub o Railway a menos que el usuario lo pida explícitamente.
   - Al terminar una tanda de cambios, haz como máximo **una** verificación limpia (por ejemplo, typecheck o build rápido) y entrega un resumen breve de qué revisar en el navegador local.

4. **Alcance quirúrgico:**
   - Cambia solo lo pedido; no reformatees código intacto, no cambies nombres ni dependencias por gusto y no agregues capas de abstracción que no se solicitaron.
   - Si el pedido es amplio, divídelo en pasos cortos y espera confirmación antes del siguiente bloque.

5. **Respuestas directas y sin relleno:**
   - Ve al grano, sin repetir instrucciones largas ni explicar obviedades.
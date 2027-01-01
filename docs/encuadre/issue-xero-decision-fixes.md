# Encuadre · cuatro casos de la fecha de inicio de Xero (UI)

Segunda parte de `issue/xero-decision-fixes` de nexo-bk, donde están las reglas, las suposiciones y lo que falta por decidir (`docs/encuadre/issue-xero-decision-fixes.md`). Pedido por Valentin el 2027-01-01. Tamaño: **M**. **Borrador.**

1. **Para qué sirve**: que la pestaña Xero ofrezca solo lo que se puede elegir en cada documento y avise antes de perder algo.
2. **Bloquea**: los botones salen de `decisions` de la API: la devolución de una venta ya declarada solo tiene «Already declared», y un «Fiscalize» sin enviar se puede cambiar a eso. **Avisa**: la ventana de conectar Xero dice que no se puede cambiar de organización mientras haya documentos en espera, y la página de resultado tiene texto para `waiting`.
3. **Terminado cuando**, en staging: los cuatro casos se ven así con la API de la misma rama.

## Pruebas
- Las funciones puras y sus pruebas pasan (96) con un sustituto de vitest, y el compilador de TypeScript no da errores nuevos; sin las dependencias instaladas no se pudo ejecutar `npm test`, `npm run lint` ni `npm run build`, ni mirarlo en el navegador. Hay que hacerlo antes de fusionar.

## Despliegue
La API de la misma rama va antes: sin el campo `decisions`, la pestaña Xero falla.

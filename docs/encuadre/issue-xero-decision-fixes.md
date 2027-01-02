# Encuadre · cuatro casos de la fecha de inicio de Xero (UI)

Segunda parte de `issue/xero-decision-fixes` de nexo-bk, donde están las reglas, las suposiciones y lo que falta por decidir (`docs/encuadre/issue-xero-decision-fixes.md`). Pedido por Valentin el 2027-01-01. Tamaño: **M**. **Borrador.**

1. **Para qué sirve**: que la pestaña Xero ofrezca solo lo que se puede elegir en cada documento y avise antes de perder algo.
2. **Bloquea**: los botones salen de `decisions` de la API: la devolución de una venta ya declarada solo tiene «Already declared», y un «Fiscalize» sin enviar se puede cambiar a eso. **Avisa**: la ventana de conectar Xero dice que no se puede cambiar de organización mientras haya documentos en espera, y la página de resultado tiene texto para `waiting`.
3. **Terminado cuando**, en staging: los cuatro casos se ven así con la API de la misma rama.

## Pruebas
- Ejecutadas el 2027-01-02: 96 pruebas pasan (95 en #43, 92 en `develop`, 49 en `main`), y `npm run lint` y `npm run build` salen limpios.
- La pestaña y las dos ventanas se comprobaron generando su HTML con datos inventados: cada documento muestra solo los botones que permite la API, y ninguno sin permiso. **Falta** mirarlas en el navegador y en staging.

## Despliegue
La API de la misma rama va antes: sin el campo `decisions`, la pestaña Xero falla.

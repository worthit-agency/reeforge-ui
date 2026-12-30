# Encuadre · Cancelar una factura (UI)

Segunda parte de A4 (acreditación VSMS). El encuadre aceptado por el usuario el 2026-12-29 está en `nexo-bk/docs/encuadre/issue-cancel-invoice.md`; la UI la pidió el 2026-12-30. Tamaño del conjunto: **G**. Backend: `POST /companies/{company}/invoices/{invoice}/cancel` (nexo-bk#61).

1. **Para qué sirve**: el Admin de empresa o el Contable cancela, desde la pestaña Invoices, una factura con un error que el cliente no ha pagado.
2. **Bloquea / avisa**: el Super Admin no ve la acción, y no sale si la API dice que no se puede (`can_cancel`). Hay que marcar que no se cobró ni se devolvió dinero. Avisa de que no se puede deshacer, de que si se pagó va un refund y de si la factura no es de hoy (día de Vanuatu). Un 409 muestra el motivo de la API; un corte dice que quedó sin terminar y se puede reintentar sin firmar dos veces.
3. **Terminado cuando**: en staging, se cancela una factura en cada canal desde la UI, la lista marca «Cancelled» sin recargar, las dos facturas se enlazan y Activity muestra «Invoice cancelled».

## Suposiciones
- La acción va en el menú «…» de la fila, como las demás acciones de fila (DESIGN.md).
- La confirmación es una casilla: es lo que se envía como `confirm_not_paid`.
- El botón para salir dice «Keep invoice», porque «Cancel» se confundiría con cancelar la factura.
- En una factura de Xero se recuerda anular después el documento allí.

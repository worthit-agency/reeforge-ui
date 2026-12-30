# Encuadre · Cancelar una factura (UI)

Segunda parte de A4 (acreditación VSMS). El encuadre aceptado por el usuario el 2026-12-29 está en `nexo-bk/docs/encuadre/issue-cancel-invoice.md`; la UI la pidió el 2026-12-30. Tamaño del conjunto: **G**. Backend: `POST /companies/{company}/invoices/{invoice}/cancel` (nexo-bk#61).

1. **Para qué sirve**: el Admin de empresa o el Contable cancela, desde la pestaña Invoices, una factura con un error que el cliente no ha pagado.
2. **Bloquea / avisa**: el Super Admin no ve la acción, y no sale si la API dice que no se puede (`can_cancel`). Hay que marcar que no se cobró ni se devolvió dinero. Avisa de que no se puede deshacer, de que si se pagó va un refund y de si la factura no es de hoy (día de Vanuatu). Un 409 muestra el motivo de la API; un corte dice que quedó sin terminar y se puede reintentar sin firmar dos veces.
3. **Terminado cuando**: en staging, se cancela una factura en cada canal desde la UI, la lista marca «Cancelled» sin recargar, las dos facturas se enlazan y Activity muestra «Invoice cancelled».

## Suposiciones
- La acción va en el menú «…» de la fila, como las demás acciones de fila (DESIGN.md), y también en el detalle, para llegar a ella desde una cancelación fallida.
- La confirmación es una casilla: es lo que se envía como `confirm_not_paid`.
- El botón para salir dice «Keep invoice», porque «Cancel» se confundiría con cancelar la factura.
- En una factura de Xero se recuerda anular después el documento allí.

## Revisión independiente (2026-12-30)
Corregido: el texto que al cancelar un refund llevaba a emitir otro, y el que negaba la cancelación mientras podía estar firmándose; además, la alternativa según el canal actual, la acción en el detalle, dos refrescos de caché y las cancelaciones rechazadas en Activity. Queda, sin corregir:
- La API no dice si la factura es venta o refund: los textos sirven para los dos.
- Una cancelación rechazada (nunca firmada) se marca «Cancellation unfinished», igual que una en duda: la API solo da su `status`.
- Si la empresa se archiva con la pestaña abierta, sale el texto genérico del 404 de Laravel, como en otras pantallas.
- Sin pruebas de componentes: el modal y los menús se comprobaron en un navegador con una API simulada, no en staging.

## Probado en staging (2026-12-30, `105fdb9`, Worth It Ltd, sin firmar nada)
- Admin y Contable ven la acción y la confirmación, con el botón desactivado hasta marcar la casilla. La cancelación `5VPJ3NC7-KMVACKO0-49` y su original `5VPJ3NC7-HE29WWO0-28` se enlazan, y Activity muestra «Invoice cancelled».

## Primera cancelación real en staging (2026-12-30, `105fdb9`, con el sí del usuario)
- El Contable canceló desde la UI la venta `5VPJ3NC7-KMVACKO0-31` (VT 115, `INV-0040` de Xero): TaxCore sandbox firmó el refund `5VPJ3NC7-KMVACKO0-50`, una sola vez.
- La lista marcó «Cancelled» sin recargar, las dos facturas se enlazan (Admin y Contable), ya no ofrecen cancelar y Activity muestra «Invoice cancelled». El PDF de la cancelación lleva el TIN del vendedor como Buyer y la 31 en Ref No.
- `INV-0040` estaba pagada en Xero (visto después, por el usuario): Xero no deja anularla, y en una venta real correspondía un refund. Antes de cancelar hay que mirarlo allí, porque nexo-bk no lo sabe.
- Segunda, con `INV-0035` sin pagar (confirmado por el usuario antes de firmar): la venta `5VPJ3NC7-HE29WWO0-24` (VT 100) quedó cancelada por `5VPJ3NC7-KMVACKO0-51`, una sola vez, sin avisos ni pendientes.
- Falta: que el usuario anule `INV-0035` en Xero y ver que no sale un aviso falso; cancelar desde la UI en una empresa del canal TaxCore; y ver que el Super Admin no tiene la acción (comprobado solo con una API simulada).

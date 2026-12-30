# Encuadre · Informe diario (UI)

Segunda parte de A5 (acreditación VSMS). El encuadre aceptado por el usuario el 2026-12-30 está en `nexo-bk/docs/encuadre/issue-daily-report.md` (API en nexo-bk#62, probada en staging). Tamaño del conjunto: **G**. Rama sobre `issue/cancel-invoice` (#40), porque las dos tocan la pestaña Invoices.

1. **Para qué sirve**: desde la pestaña Invoices, el Admin o el Contable elige un día y ve lo facturado, para cuadrar la caja, y lo baja en PDF.
2. **Bloquea**: un día futuro (el de Vanuatu, esté donde esté el navegador) o anterior a 2020. **Avisa**: si el día no ha terminado, si hay documentos sin fiscalizar que no están incluidos, y si no hubo facturas.
3. **Terminado cuando**: en staging, el Admin y el Contable abren el informe del 2026-12-31, ven VT 215 en refunds y dos cancelaciones, y bajan el PDF con las mismas cifras.

## Suposiciones
- Se abre en el día de hoy de Vanuatu.
- Lo ve quien ve la empresa, también el Super Admin y en empresas archivadas: el botón no depende de un permiso.
- Los importes se ven sin decimales, como en el resto de la UI, salvo que los tengan: redondear impediría cuadrar.
- El botón es secundario: consultar no es la acción principal de la pestaña.

## Hecho (2026-12-30)
- Botón «Daily report» en Invoices y su ventana (`DailyReportModal`), con la descarga del PDF. 86 pruebas, tipos, estilo y build limpios.
- Recorrido en un navegador con una API simulada y el reloj de otro huso: día inicial, día abierto, documentos no incluidos, día vacío, fecha futura o borrada, error con reintento, fallo del PDF, móvil, canal Xero y usuario sin permisos.
- Sin pruebas de componentes: el repositorio no las tiene.

## Revisión independiente (2026-12-30)
Nada bloqueaba. Corregido: al bajar el PDF se vuelve a leer el informe, para que la pantalla no quede con cifras anteriores; la ventana abierta pasa de día sola a medianoche de Vanuatu; el fallo de un PDF dice de qué día es y no se pierde al cambiar de día; mensajes de fecha exactos; avisos para lectores de pantalla; las tablas solo pasan a tarjetas en el móvil; la nota de cancelaciones dice que también están en los medios de pago.

Queda:
- Si la UI se publica antes que la API, la ventana muestra un mensaje interno de Laravel: la API va primero.
- Lo que solo se ve con pruebas de componentes (qué día se pide al bajar el PDF, qué columna lleva cada importe) se comprobó en el navegador, no con pruebas automáticas.

## Probado en staging (2026-12-30, `3300775`, Worth It Ltd, solo lectura)
- Admin y Contable abren el informe del 2026-12-31: 2 refunds, VT 215 y dos cancelaciones. El PDF que baja cada uno lleva las mismas cifras. También el 29 (cinco ventas y cinco refunds de VT 575) y un día vacío. Sin errores ni escrituras.
- Sin comprobar: el Super Admin en staging (no hay cuenta de prueba creada).

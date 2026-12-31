# Relevo · issue/daily-report · 2026-12-30

## Tarea
A5 de la acreditación VSMS: informe diario. Encuadre y pruebas: `docs/encuadre/issue-daily-report.md` (aquí la UI; en nexo-bk, la API).

## Hecho
- API en worthit-agency/nexo-bk#62 y UI en worthit-agency/reeforge-ui#41, las dos revisadas, publicadas en staging y comprobadas como Admin y Contable. Sin fusionar.

## Falta
1. Una persona fusiona, en este orden: reeforge-ui#40 (cancelar), nexo-bk#62 y reeforge-ui#41.
2. A4: `docs/relevo/issue-cancel-invoice.md`. `INV-0035` seguía en «Awaiting Payment» en Xero; cuando salga «Voided» y pase la hora en punto siguiente, leer que no hay aviso.
3. A9 (buscar facturas por número, fecha o comprador): sin encuadrar. Va en rama nueva.
4. Correo a DCIR (`nexo-bk/docs/correo-dcir.md`, solo en el ordenador del usuario): sin confirmar si se envió.

## Decisiones
- 2026-12-30 · usuario · informe de un solo día, en pantalla y PDF.

## Cuidado
- Staging sirve las ramas, no `develop`: API `fb6358a`, UI `3300775`.
- Las cancelaciones dicen «no money changed hands» por la casilla que se marca al cancelar: nexo-bk no comprueba en Xero si la factura está pagada. Propuesto como mejora, sin decidir.

## Preguntas abiertas
- ¿El PDF debe separar los miles con espacio, como la pantalla? Hoy usa coma.

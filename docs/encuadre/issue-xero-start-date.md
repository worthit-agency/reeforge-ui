# Encuadre · Fecha de inicio de Xero (UI)

Segunda parte de la fecha de inicio de Xero. El encuadre aceptado por el usuario el 2026-12-31 está en `nexo-bk/docs/encuadre/issue-xero-start-date.md` (API en la rama `issue/xero-start-date` de nexo-bk). Tamaño: **M**.

1. **Para qué sirve**: que el Admin o el Contable diga, en cada documento de Xero anterior a la conexión, si TaxCore ya lo tiene o si hay que fiscalizarlo.
2. **Bloquea**: el Super Admin no decide, solo lo ve; no se puede cambiar una decisión. **Avisa**: antes de guardar, una ventana dice qué pasa con cada opción y que es definitiva.
3. **Terminado cuando**: en staging, un documento anterior a la conexión sale en la pestaña Xero con sus dos botones; «Already declared» lo quita de la lista y «Fiscalize» lo envía a TaxCore.

## Suposiciones
- Los botones van debajo del motivo, solo en las filas que esperan una decisión; el resto de la lista no cambia.
- La fecha de inicio sale bajo el nombre de la organización.
- Si otra persona ya decidió, se dice sin tono de error y la lista se actualiza.

## Hecho (2026-12-31)
- 94 pruebas, tipos, estilo y build limpios. Recorrido en el navegador contra la API en local, con una base temporal y datos inventados: los dos botones con el Contable, la actividad y la lista sin botones con el Super Admin, un corte de red con reintento, otra persona que decide antes, pantalla ancha y móvil.
- El aviso de la página de la empresa dice cuántos documentos esperan una decisión. El motivo largo ahora parte línea en la tabla: empujaba la última columna fuera de la vista.
- Falta: staging. La API va antes: sin ella no hay fecha de inicio ni decisión.

## Revisión independiente (2026-12-31)
Corregido: desconectar Xero o archivar avisa de cuántos documentos en espera se quitan de la lista; «Sync now» ya no promete que todo sale en Invoices; la lista se refresca sola cada 30 segundos mientras hay algo en espera, y también al desconectar. 95 pruebas. Los componentes siguen sin pruebas automáticas: se miraron en el navegador.

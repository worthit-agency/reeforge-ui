# Encuadre · Buscar facturas (UI)

Segunda parte de A9 (acreditación VSMS). El encuadre aceptado por el usuario el 2026-12-30 está en `nexo-bk/docs/encuadre/issue-search-invoices.md` (API en la rama `issue/search-invoices` de nexo-bk). Tamaño: **M**. Rama sobre `issue/daily-report` (#41), porque las dos tocan la pestaña Invoices.

1. **Para qué sirve**: encontrar una factura en segundos desde la pestaña Invoices, por su número, el TIN del comprador o el día.
2. **Bloquea**: un rango al revés o anterior a 2020 (no se pide nada). **Avisa**: cuántas facturas coinciden, para que no parezca la lista completa, y si no hay ninguna, con «Show all invoices».
3. **Terminado cuando**: en staging, el Admin y el Contable encuentran `5VPJ3NC7-HE29WWO0-24` por su número fiscal, por `HE29WWO0-24` y por `INV-0035`, una factura por el TIN y las de un solo día.

## Suposiciones
- Busca al dejar de escribir (0,3 s) o con Enter. Al cambiar un filtro vuelve a la página 1; los contadores cuentan lo encontrado.
- La lista llama a una factura de Xero por su número (`INV-0035`); a una de la API, por su External ID, como hasta ahora. El detalle añade el número propio y el TIN del comprador.
- «Show all invoices» quita también el filtro de estado.
- Los días son de Vanuatu y cuentan desde la firma; sin firma, desde la creación. La columna Created es otra fecha y va en la hora del navegador, así que puede mostrar un día distinto.

## Hecho (2026-12-30)
- 92 pruebas, tipos, estilo y build limpios. Recorrido en un navegador con una API simulada: número, TIN, estado, un día, rango al revés, sin resultados, error con reintento, detalle y móvil.
- Falta: publicarlo en staging y comprobarlo con los dos roles. La API va antes: sin ella, la búsqueda no filtra nada y la lista sale entera como si coincidiera.

## Revisión independiente (2026-12-30)
Nada bloqueaba. Corregido: una fecha a medias o imposible da error y oculta la lista, en vez de mostrarla entera; «Show all invoices» vacía también esas fechas y deja el foco en la búsqueda; al borrar la última factura de una página se pasa a la anterior; un lector de pantalla oye que no hay resultados y el error de fechas; la ayuda dice que el día es el de la firma; el detalle de una factura de Xero muestra su External ID, que otras ventanas siguen usando.

Queda: el repositorio no tiene pruebas de componentes, así que esto se comprobó en el navegador. Sin probar en Firefox, Safari ni con un lector de pantalla real.

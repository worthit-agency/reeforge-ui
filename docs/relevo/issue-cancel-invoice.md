# Relevo · issue/cancel-invoice · 2026-12-30

## Tarea
UI de A4 (acreditación VSMS). Encuadre y pruebas: `docs/encuadre/issue-cancel-invoice.md`.
1. **Para qué sirve**: el Admin de empresa o el Contable cancela una factura con un error que el cliente no ha pagado.
2. **Bloquea**: Super Admin, `can_cancel` falso, casilla sin marcar. **Avisa**: no se deshace, si se pagó va un refund, si no es de hoy, si viene de Xero.
3. **Terminado cuando**: se cancela desde la UI en staging en los dos canales y al anular en Xero no sale un aviso falso.

## Hecho
- PR 40 de `worthit-agency/reeforge-ui` a `develop`, abierto; revisión independiente hecha y sus dos bloqueos corregidos.
- Publicado en la UI de staging (`105fdb9`; lo posterior es solo documentación).
- Canal Xero: cancelada la venta `5VPJ3NC7-KMVACKO0-31` (`INV-0040`), firmada como `5VPJ3NC7-KMVACKO0-50`. Lista, enlaces, PDF y Activity comprobados.

## Falta
1. Probar «cancelar y luego anular en Xero» con `5VPJ3NC7-HE29WWO0-24` (`INV-0035`, VT 100), solo si el usuario confirma que está en la organización Worth It Ltd, en «Awaiting Payment» y sin pagos; si no, con una factura nueva que él apruebe en Xero. Pide un sí antes de firmar. Es la única venta de Xero cancelable, sin aviso y posterior a octubre.
2. Cancelar desde la UI en una empresa del canal TaxCore: hace falta una cuenta de prueba en una, y un sí para firmar.
3. Fusionar el PR 40 (lo decide una persona). Después, en nexo-bk: quitar «falta la UI» de `CLAUDE.md`, borrar `docs/relevo/issue-cancel-invoice.md` y actualizar los documentos de acreditación.

## Decisiones
- 2026-12-30 · usuario · cancelar la 31 y no la 45, que era un refund.
- 2026-12-30 · usuario · `INV-0040` tiene un pago real o conciliado: se deja como está en Xero, sin quitar el pago ni crear una nota de crédito.

## Cuidado
- La API no dice si una factura es venta o refund: mira el `journal` antes de proponer una para cancelar.
- Si un script falla tras pulsar «Cancel invoice», lee el estado en la API antes de decir que no se envió o repetirlo.
- La auditoría guarda IP de Cloudflare (172.68.x, 172.69.x): probablemente falta `TRUSTED_PROXIES` en el servidor. Sin investigar.

## Preguntas abiertas
- ¿`INV-0035` está sin pagar en Xero?

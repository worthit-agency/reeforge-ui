# Encuadre · NEX-21 · Onboarding guiado en la UI (G-11)

Aceptado por el usuario el 2026-12-21. Tamaño: **M**. Backend: nexo-bk#46 (`GET /companies/{company}/onboarding`).

1. **Para qué sirve**: el Admin de una empresa nueva ve qué le falta para fiscalizar y llega a cada paso con un clic; Worth It ve en qué paso está cada cliente.
2. **Bloquea / avisa**: no bloquea nada nuevo (la API ya impide fiscalizar sin certificado); el Contable no lo ve. Avisa de los pasos obligatorios pendientes (p. ej. «Conectar Xero»); invitar contables es solo recomendado.
3. **Terminado cuando**: en staging, una empresa `xero` nueva muestra certificado, canal, conexión, mapeo y contables; cada paso se marca al completarlo, sin recargar, y al terminar los obligatorios el panel desaparece.

Formato (elegido por el usuario): panel en la página de la empresa, encima de las pestañas. Descartado: una pestaña «Setup».

## Suposiciones
- El panel no se puede cerrar; vuelve a salir si se revoca el único certificado vigente o se desconecta Xero.
- Al completar lo obligatorio desaparece aunque no haya contables.
- El Super Admin ve los mismos pasos; en los que no puede hacer se dice quién los hace.
- Si la empresa no tiene Admin, al Super Admin le sale primero «Invitar al Admin» (deducido de la lista de usuarios; la API no lo incluye).
- Las empresas archivadas no muestran el panel.
- Textos en inglés, como el resto de la UI.

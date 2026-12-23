# Encuadre · G-20 · Revocar certificado en la UI

Aceptado por el usuario el 2026-12-22. Tamaño: **M**. Backend: nexo-bk#45 (`POST /companies/{company}/certificates/{certificate}/revoke`).

1. **Para qué sirve**: si TaxCore anula un certificado (robo, pérdida, cierre del local), el Admin de la empresa o Worth It lo revoca desde la pestaña Certificates, sin usar la API.
2. **Bloquea / avisa**: el Contable no ve la acción; el Super Admin ve «Revoke», no «Delete»; no sale en certificados ya revocados ni en empresas archivadas. Avisa antes de que es definitivo, de que ese UID no se puede volver a subir y, si es el último vigente, de que la empresa no podrá fiscalizar. Avisa después de las facturas sin resolver: al reenviarlas se firman con otro certificado.
3. **Terminado cuando**: en staging, el Admin y el Super Admin revocan un certificado falso desde la UI, la etiqueta cambia a «Revoked» sin recargar y Activity muestra «Certificate revoked».

## Suposiciones
- El motivo es opcional, máximo 500 caracteres, y se dice que queda en la actividad de la empresa.
- Basta un botón rojo de confirmación, sin escribir el UID.
- Un certificado caducado también se puede revocar (la API lo permite).
- Textos en inglés, como el resto de la UI. La ventana sigue el diseño de la de borrar.

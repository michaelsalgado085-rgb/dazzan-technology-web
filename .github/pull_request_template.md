## Qué cambia

<!-- Una o dos frases. Qué regla (RN-xx) o requisito (RF-xx) cubre. -->

## Cómo se probó

<!-- Pruebas nuevas, navegador, SQL. Qué NO se pudo verificar. -->

## Uso de IA

<!-- Qué escribió la IA y qué escribí yo. Si corregí o rechacé algo, se anota en docs/BITACORA-IA.md. -->

## Checklist de revisión del diff (módulo 9, principio 12)

Leído línea a línea, no solo el verde del CI:

- [ ] No hay comportamiento que nadie pidió.
- [ ] No se borró, comentó ni aflojó ninguna prueba o validación.
- [ ] No aparece ninguna dependencia nueva (o se preguntó y está justificada).
- [ ] No se duplicó lógica que ya existía (`utils.js`, `dominio/`).
- [ ] Cada función hace una sola cosa y el dominio no toca el DOM.
- [ ] No hay secretos, contraseñas ni datos reales de clientes en el diff.
- [ ] Si cambió la base: migración nueva, prueba SQL e `instalacion-completa.sql` regenerada.
- [ ] Puedo explicar cada línea en la sustentación.

# Spec: Docente — Calificar y solicitar excepción

**Rol(es):** DOCENTE
**Ruta:** `/docente/evaluaciones/:evaluacionId/calificaciones`
**Objetivo:** registrar la nota de cada estudiante en una evaluación, corregirla y, si el subperiodo ya está cerrado, pedir una excepción al Directivo.
**Viabilidad:** ⛔ Bloqueada hasta B5 (estudiantes del curso), B7 (notas de la evaluación) y B8 (calificación por id). Sin ellas no se puede mostrar la lista de estudiantes ni sus notas.

## Qué ve y qué puede hacer
- **Planilla de la evaluación:** encabezado con asignatura, curso, nombre de la evaluación, fecha y ponderación; una fila por estudiante con apellidos y nombres, el campo de nota y el estado ("Sin nota" o la nota).
- **Poner nota:** escribir de 1,0 a 7,0 en cada fila; los cambios quedan marcados como "Sin guardar" hasta pulsar el botón **Guardar notas**, que envía solo las filas modificadas (un `POST` por nota nueva y un `PATCH` por nota corregida).
- **Resultado del guardado:** cada fila muestra "Guardado" o su error. Si algunas fallan, el botón informa "3 notas guardadas, 1 con error" y deja las fallidas marcadas para reintentar. Las ya guardadas no se reenvían.
- **Cambios sin guardar:** al salir de la pantalla con notas sin guardar, se pide confirmación.
- **Corregir nota:** editar una nota ya puesta; se guarda con el mismo botón.
- **Solicitar excepción:** cuando el subperiodo está cerrado y no se puede editar directamente, la fila ofrece **Pedir cambio**: se abre un diálogo con la nota actual, el nuevo resultado propuesto y el motivo.
- **Estado de la solicitud:** si hay una solicitud `PENDIENTE` en esa nota, la fila lo indica ("Cambio pendiente de aprobación") y no deja crear otra.

## Endpoints (solo los del contrato, `docs/api-contrato.md`)
| Acción | Endpoint | Notas |
|---|---|---|
| Datos de la evaluación | `GET /api/notas/evaluaciones/{id}` | |
| Estudiantes del curso | **no existe** (B5) | |
| Notas ya puestas | **no existe** (B7) | Hoy solo hay `GET /calificaciones/estudiante/{id}` |
| Poner nota | `POST /api/notas/calificaciones` | `{ evaluacionId, estudianteId, resultado }` |
| Corregir nota | `PATCH /api/notas/calificaciones/{id}` | `{ resultado }`, 204 |
| Pedir excepción | `POST /api/notas/solicitudes-exception-calificacion` | `{ calificacionId, solicitantePersonaRolId, motivo, nuevoResultado }` |

## Reglas de negocio que aplican
- El docente propone el `nuevoResultado` (1,0 a 7,0); el Directivo solo aprueba o rechaza.
- Una calificación admite **una sola solicitud PENDIENTE**.
- La nota mínima para aprobar es 4,0; las notas menores se muestran con rojo de alerta e icono.
- **Confirmado en el backend (ms-evaluaciones-notas):** poner o corregir una nota directamente exige que el subperiodo esté `ABIERTO`; si está cerrado responde 422 con "Use una Solicitud de excepción". Por eso: subperiodo abierto → campo editable y **Guardar notas**; subperiodo cerrado → las notas existentes no se editan y ofrecen **Pedir cambio**.
- **Límite:** en un subperiodo cerrado **no se puede poner una nota nueva** (la solicitud exige una calificación ya existente). Las filas sin nota quedan deshabilitadas con el texto "Subperiodo cerrado: no se pueden agregar notas".
- Al **aprobar** una solicitud, el backend aplica la nueva nota solo y la solicitud queda `EJECUTADA`; la pantalla refleja la nota nueva al recargar.
- El backend rechaza una segunda nota del mismo estudiante en la misma evaluación (409, "ya tiene una calificación").
- El backend **no valida el rango** de la nota al crearla o corregirla (solo la restricción de la base de datos, que respondería un error genérico). La validación de 1,0 a 7,0 es obligatoria en el frontend.
- Una evaluación solo se puede calificar para estudiantes con matrícula `ACTIVA` en el curso.

## Estados
- **Cargando:** esqueleto de la planilla; el botón **Guardar notas** muestra "Guardando…" y se deshabilita mientras envía.
- **Vacío:** "Este curso aún no tiene estudiantes matriculados".
- **Error:** al cargar, "No pudimos cargar la planilla", con **Reintentar**; al guardar, el error aparece en cada fila afectada, que conserva lo escrito.
- **Sin permiso (403):** "No puedes calificar esta evaluación" (evaluación de otro docente).
- **Validaciones del formulario:** nota entre 1,0 y 7,0 con un decimal ("La nota debe estar entre 1,0 y 7,0"); aceptar coma o punto al escribir; motivo obligatorio en la solicitud; nuevo resultado distinto del actual.

## Diseño
- Referencia visual: planilla densa, tipo libro de clases, con renglones finos de cuaderno; la fila activa se resalta con borde azul tinta.
- Responsive: escritorio primero; en móvil, una fila por tarjeta con el campo grande.
- Accesibilidad: cada campo tiene etiqueta con el nombre del estudiante; Tab y Enter pasan al estudiante siguiente; el botón **Guardar notas** es siempre alcanzable (fijo al pie en móvil).

## Criterios de aceptación
- [ ] La planilla lista los estudiantes matriculados con nombres reales.
- [ ] Las notas escritas se guardan juntas con **Guardar notas** y quedan al recargar; solo se envían las filas modificadas.
- [ ] Si una fila falla, las demás se guardan y la fallida queda marcada para reintentar.
- [ ] Salir con notas sin guardar pide confirmación.
- [ ] Una nota fuera de 1,0 a 7,0 no se envía y muestra el error.
- [ ] Una nota menor a 4,0 se ve con rojo, icono y coma decimal.
- [ ] Pedir un cambio crea la solicitud y la fila pasa a "pendiente"; no se puede crear una segunda.
- [ ] Probado contra el backend real con un docente y un curso con estudiantes.

## Pendientes de backend detectados
- **B5, B7, B8:** ver arriba.
- **B20 (menor):** el actor viaja en el body.
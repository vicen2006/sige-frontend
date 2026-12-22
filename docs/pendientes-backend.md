# Pendientes de backend detectados desde el frontend

Cosas que el frontend necesita y que el backend aún no ofrece. Se actualiza al escribir las specs.

## Abiertos

- [ ] CORS en el gateway para el origen del frontend (solo si se deja de usar el proxy de desarrollo).
- [ ] Ruta y autenticación del WebSocket de mensajería (`/ws-mensajeria`) a través del gateway.
- [ ] Participantes en `ConversacionResponse`.
- [ ] Listado de comunicados y de solicitudes de acceso a conversación.
- [ ] Notificaciones: entidad de origen y rol destinatario.
- [ ] Notificaciones: catálogo de valores de `tipoEvento` en el contrato (hoy es `string` libre; sin él, todas usan el mismo icono y texto).
- [ ] Notificaciones: aclarar en el contrato que `fechaLectura` es nula mientras el estado es `ENVIADA` (hoy figura como `string`).
- [ ] Calendario: filtro por persona.
- [ ] Anotaciones: documentar en el contrato que `GET /api/anotaciones/anotaciones` ordena por `fechaCreacion` descendente (el backend ya lo hace).
- [ ] Listado o búsqueda de estudiantes (por curso o por nombre), para filtrar anotaciones por estudiante sin partir desde una anotación.
- [ ] **Apoderado/Estudiante:** poder leer su matrícula/curso (p. ej. `GET /matriculas/mis-matriculas` o abrir `matriculas?estudianteId=` con comprobación de propiedad).
- [ ] Comprobación de propiedad en notas y anotaciones por `estudianteId` para APODERADO/ESTUDIANTE.
- [ ] Tomar el actor (`personaRolId`) desde el token en vez del body (ya existen los headers `X-Persona-*`); empezar por `modificadorPersonaRolId` de anotaciones.
- [ ] Anotaciones: comprobar autoría al modificar y anular (DOCENTE solo las suyas; INSPECTOR cualquiera) y que el actor del body (`modificadorPersonaRolId`, `anuladorPersonaRolId`, `autorPersonaRolId`) coincida con el token. Hoy solo lo aplica la interfaz.
- [ ] Nombres de estudiantes en la respuesta de `GET /matriculas` o un endpoint de nombres por lote, para ordenar la lista de un curso por nombre sin una cadena de llamadas por estudiante.
- [ ] Anotaciones: aclarar en el contrato que `gravedad` es nula (o se omite) fuera de NEGATIVA en `CrearAnotacionRequest` y en `AnotacionResponse` (hoy figura como `GravedadAnotacion`).
- [ ] Verificar que ningún cliente Feign interno dependa de RUT/correo/teléfono de `GET /personas/{id}` (ahora devuelve versión pública sin headers).
- [ ] Auditoría de matrículas: el actor de rol queda `null` si quien actúa es DIRECTIVO.
- [ ] Opcional: validar que las ponderaciones de un subperiodo sumen 100.
- [ ] Evaluaciones: comprobar que `asignacionDocenteId` pertenezca al docente del token y esté VIGENTE, al crear (`POST /api/notas/evaluaciones`) y al listar (`GET /api/notas/evaluaciones`). Hoy solo lo aplica la interfaz.
- [ ] Evaluaciones: documentar en el contrato que `nombre` de `CrearEvaluacionRequest` tiene máximo 150 caracteres (`VARCHAR(150) NOT NULL`) y validar el largo antes de insertar (hoy no se valida y puede terminar en 500).
- [ ] Evaluaciones: comprobar que `subperiodoAcademicoId` pertenezca al año (periodo académico) del curso de la asignación.
- [ ] Calificaciones: comprobar que la evaluación pertenezca a una asignación del docente del token en `GET /api/notas/calificaciones`, `POST /api/notas/calificaciones` y `PATCH /api/notas/calificaciones/{id}`. Hoy solo lo aplica la interfaz.
- [ ] Calificaciones: comprobar que `estudianteId` tenga matrícula `ACTIVA` en el curso de la asignación de la evaluación al crear (`POST /api/notas/calificaciones`).
- [ ] Calificaciones: validar que `resultado` tenga un decimal como máximo (hoy MySQL redondea en silencio) y alinear la entidad (`precision = 5`) con la migración (`DECIMAL(2,1)`).
- [ ] Calificaciones: documentar en el contrato el 409 de `POST /api/notas/calificaciones` cuando el estudiante ya tiene nota en la evaluación.
- [ ] Calificaciones: un endpoint por lote para crear o modificar las notas de una evaluación en una sola petición (hoy una petición por estudiante).
- [ ] Límites contra fuerza bruta en el login y CORS de producción.
- [ ] Roles duplicados: restricción única en la BD para un rol `ACTIVO` por persona (hoy el 409 solo se valida en el servicio y dos asignaciones simultáneas pueden duplicarlo), y desactivar las filas duplicadas creadas antes de esa validación.

## Resueltos (lote 1)

- [x] `fechatermino` → `fechaTermino`.
- [x] Listados: períodos, cursos, niveles, asignaturas, matrículas, asignaciones por curso, evaluaciones, calificaciones, solicitudes.
- [x] Resolver `apoderadoId`/`estudianteId` desde `personaRolId`.
- [x] Validación de nota 1.0–7.0, ponderación 1–100 y fecha dentro del subperiodo.
- [x] Filtro `hasta` de anotaciones; `modificar` exige vigente y actor válido.
- [x] 409 al asignar un rol ya activo.
- [x] `GET /personas/{id}` oculta datos personales a quien no corresponde.

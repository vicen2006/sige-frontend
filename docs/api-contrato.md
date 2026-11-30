# Contrato de la API de SIGE (para el frontend)

> Generado a partir de los controllers y DTOs del backend (`ViceAsd18/SIGE`). Si el backend cambia, este documento debe actualizarse.
> **Regla para quien implemente el frontend:** no inventar endpoints ni campos. Si algo que necesitas no está aquí, falta en el backend: anótalo como pendiente, no lo simules.

## Cómo se llama a la API

- **Base URL (desarrollo):** `http://localhost:8080/api` (gateway). Cada servicio cuelga de `/api/<servicio>`; el gateway quita ese prefijo antes de reenviar.
- **Formato:** JSON. Fechas `AAAA-MM-DD`, horas `HH:mm:ss`, fecha-hora ISO sin zona (`2026-10-12T10:30:00`).
- **Autenticación:** `POST /api/identidad/auth/login` devuelve `{ token, tipo: "Bearer", personaId, usuario, roles: string[] }`. Todo lo demás exige `Authorization: Bearer <token>`.
- **El token (JWT, HS256)** trae: `sub` = personaId, `usuario`, `exp`, y `roles` = `[{ personaRolId, rol }]`. **El login solo devuelve los nombres de rol; el `personaRolId` hay que leerlo decodificando el payload del JWT** (base64url, sin verificar firma en el cliente). Una persona puede tener varios roles: la interfaz debe dejar elegir el rol activo y usar su `personaRolId`.
- **Roles:** `ESTUDIANTE`, `APODERADO`, `DOCENTE`, `INSPECTOR`, `ADMINISTRATIVO`, `DIRECTIVO`.
- **Autorización:** el gateway valida el rol por ruta (columna *Roles* de cada endpoint) y responde **403** si no corresponde, **401** si falta el token o es inválido.

## Formato de errores

Los servicios responden `{ "timestamp", "status", "error", "mensaje" }`. El `mensaje` está pensado para mostrarse al usuario.

| Status | Significado |
|---|---|
| 400 | Parámetro mal formado |
| 401 | Sin token / token inválido o vencido (lo responde el gateway, sin cuerpo con este formato) |
| 403 | Rol sin permiso (gateway) o acción no autorizada para ese convocante (calendario) |
| 404 | Recurso inexistente |
| 409 | Duplicado (por ejemplo, año de periodo repetido) |
| 422 | Regla de negocio incumplida (estado inválido, motivo faltante, rol incorrecto…) |
| 500 | Error inesperado. Hoy una **ruta inexistente** también responde 500 en vez de 404 |

## Enums

| Enum | Valores |
|---|---|
| `EstadoPeriodo` | ABIERTO, CERRADO |
| `EstadoMatricula` | ACTIVA, RETIRADA, FINALIZADA |
| `EstadoVigencia` | VIGENTE, NO_VIGENTE |
| `EstadoSolicitud` | PENDIENTE, APROBADA, RECHAZADA, EJECUTADA |
| `CategoriaAnotacion` | POSITIVA, NEGATIVA, ACADEMICA |
| `GravedadAnotacion` | LEVE, GRAVE, GRAVISIMA (obligatoria solo si la categoría es NEGATIVA; prohibida en las demás) |
| `EstadoAnotacion` | VIGENTE, ANULADA |
| `TipoAlcanceComunicado` | CURSO, NIVEL, ESTABLECIMIENTO |
| `EstadoNotificacion` | ENVIADA, LEIDA |
| `TipoReunion` | APODERADO_DOCENTE, CURSO, INSTITUCIONAL, CONSEJO_PROFESORES, CONVIVENCIA_DISCIPLINARIA |
| `EstadoReunion` | PROGRAMADA, REALIZADA, CANCELADA |
| `TipoEventoInstitucional` | ACTIVIDAD_INSTITUCIONAL, DIA_NO_LECTIVO |
| `TipoItemCalendario` | REUNION, EVALUACION, EVENTO_INSTITUCIONAL, CIERRE_SUBPERIODO, CIERRE_PERIODO |
| `TipoRelacionApoderado` | PRINCIPAL, SECUNDARIO |

## Reglas de negocio que la interfaz debe respetar

- **Notas:** el docente propone el `nuevoResultado` (1.0–7.0) al crear la solicitud de excepción; el directivo solo aprueba o rechaza. Una calificación admite una sola solicitud PENDIENTE.
- **Matrícula:** RETIRADA y FINALIZADA son terminales. Retirar exige `motivo`. Reincorporar = crear matrícula nueva.
- **Cierre académico:** lo hace un DIRECTIVO por subperiodo; el periodo se cierra solo cuando todos sus subperiodos están cerrados. No hay reapertura.
- **Anotaciones:** anular exige `motivo`. Crear, modificar y anular solo DOCENTE o INSPECTOR.
- **Mensajería:** el estudiante **no escribe** en la versión 1 (solo lectura). Inspector y directivo acceden a una conversación solo mediante una solicitud de acceso aprobada por un directivo.
- **Calendario:** rango máximo de 366 días por consulta. Los cierres aparecen solo después de cerrarse.


## Identidad y acceso — `/api/identidad`

### `POST /api/identidad/auth/login`
- **Roles:** pública (sin token)
- **Body:** **LoginRequest** = `{ usuario: string, password: string }`
- **Respuesta:** **LoginResponse** = `{ token: string, tipo: string, personaId: number, usuario: string, roles: string[] }`

### `POST /api/identidad/personas`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Body:** **CrearPersonaRequest** = `{ rutDocumentoIdentidad: string, nombres: string, apellidos: string, fechaNacimiento: string, email: string, telefono: string, usuario: string, password: string }`
- **Respuesta:** **PersonaResponse** = `{ id: number, rutDocumentoIdentidad: string, nombres: string, apellidos: string, fechaNacimiento: string, email: string, telefono: string, usuario: string }`

### `GET /api/identidad/personas/{id}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** depende de quién llama. Para ADMINISTRATIVO, DIRECTIVO o la propia persona: **PersonaResponse** = `{ id: number, rutDocumentoIdentidad: string, nombres: string, apellidos: string, fechaNacimiento: string, email: string, telefono: string, usuario: string }`. Para cualquier otro: **PersonaPublicaResponse** = `{ id: number, nombres: string, apellidos: string, usuario: string }`. La interfaz debe tratar RUT, fecha de nacimiento, email y teléfono como opcionales.

### `GET /api/identidad/personas/{id}/roles`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** Lista de **RolActivoResponse** = `{ personaRolId: number, nombreRol: string, fechaInicio: string }`

### `POST /api/identidad/personas/{id}/roles`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Body:** **AsignarRolRequest** = `{ nombreRol: string }`
- **Respuesta:** **RolActivoResponse** = `{ personaRolId: number, nombreRol: string, fechaInicio: string }`
- **Errores:** 409 si la persona ya tiene ese rol activo.

### `PATCH /api/identidad/personas/roles/{personaRolId}/desactivar`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Respuesta:** — (sin cuerpo, 204)

### `GET /api/identidad/persona-roles/{id}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** **PersonaRolResponse** = `{ id: number, personaId: number, nombreRol: string, estado: string, fechaInicio: string, fechaTermino: string }`


## Estudiantes y apoderados — `/api/estudiantes`

### `POST /api/estudiantes/apoderados`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Body:** **CrearApoderadoRequest** = `{ personaRolId: number }`
- **Respuesta:** **ApoderadoResponse** = `{ id: number, personaRolId: number }`

### `POST /api/estudiantes/apoderados/{apoderadoId}/estudiantes/{estudianteId}`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Body:** **AsociarEstudianteRequest** = `{ tipoRelacion: TipoRelacionApoderado }`
- **Respuesta:** **ApoderadoEstudianteResponse** = `{ id: number, apoderadoId: number, estudianteId: number, tipoRelacion: TipoRelacionApoderado }`

### `GET /api/estudiantes/apoderados/{apoderadoId}/estudiantes`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** Lista de **EstudianteRelacionResponse** = `{ estudianteId: number, tipoRelacion: TipoRelacionApoderado }`

### `POST /api/estudiantes/estudiantes`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Body:** **CrearEstudianteRequest** = `{ personaRolId: number }`
- **Respuesta:** **EstudianteResponse** = `{ id: number, personaRolId: number }`

### `GET /api/estudiantes/estudiantes/{id}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** **EstudianteResponse** = `{ id: number, personaRolId: number }`

### `GET /api/estudiantes/estudiantes/por-persona-rol/{personaRolId}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** **EstudianteResponse** = `{ id: number, personaRolId: number }`
- **Errores:** 404 si ese `personaRol` no es un estudiante.

### `GET /api/estudiantes/apoderados/por-persona-rol/{personaRolId}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** **ApoderadoResponse** = `{ id: number, personaRolId: number }`
- **Errores:** 404 si ese `personaRol` no es un apoderado.

### `GET /api/estudiantes/estudiantes/{estudianteId}/apoderados`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** Lista de **ApoderadoRelacionResponse** = `{ apoderadoId: number, personaRolId: number, tipoRelacion: TipoRelacionApoderado }`


## Académico — `/api/academico`

### `POST /api/academico/asignaciones-docente`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Body:** **CrearAsignacionDocenteRequest** = `{ docentePersonaRolId: number, asignaturaId: number, cursoId: number, fechaInicioVigencia: string }`
- **Respuesta:** **AsignacionDocenteResponse** = `{ id: number, docentePersonaRolId: number, asignaturaId: number, cursoId: number, fechaInicioVigencia: string, fechaTerminoVigencia: string, estado: EstadoVigencia }`

### `PATCH /api/academico/asignaciones-docente/{id}/finalizar`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Body:** `{ "fechaTermino": "AAAA-MM-DD" }`
- **Respuesta:** — (sin cuerpo, 204)

### `GET /api/academico/asignaciones-docente/{id}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** **AsignacionDocenteResponse** = `{ id: number, docentePersonaRolId: number, asignaturaId: number, cursoId: number, fechaInicioVigencia: string, fechaTerminoVigencia: string, estado: EstadoVigencia }`

### `GET /api/academico/asignaciones-docente`
- **Roles:** ADMINISTRATIVO, DIRECTIVO, DOCENTE, INSPECTOR, APODERADO
- **Query:** `docentePersonaRolId?`, `cursoId?` (al menos uno; si faltan ambos, 422)
- **Respuesta:** Lista de **AsignacionDocenteResponse** = `{ id: number, docentePersonaRolId: number, asignaturaId: number, cursoId: number, fechaInicioVigencia: string, fechaTerminoVigencia: string, estado: EstadoVigencia }`

### `POST /api/academico/asignaturas`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Body:** **CrearAsignaturaRequest** = `{ nombre: string }`
- **Respuesta:** **AsignaturaResponse** = `{ id: number, nombre: string }`

### `GET /api/academico/asignaturas`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** Lista de **AsignaturaResponse** = `{ id: number, nombre: string }`

### `GET /api/academico/asignaturas/{id}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** **AsignaturaResponse** = `{ id: number, nombre: string }`

### `POST /api/academico/cursos`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Body:** **CrearCursoRequest** = `{ nivelEducativoId: number, periodoAcademicoId: number, paralelo: string, profesorJefePersonaRolId: number }`
- **Respuesta:** **CursoResponse** = `{ id: number, nivelEducativoId: number, periodoAcademicoId: number, paralelo: string, profesorJefePersonaRolId: number }`

### `GET /api/academico/cursos`
- **Roles:** cualquier usuario autenticado
- **Query:** `periodoAcademicoId?`
- **Respuesta:** Lista de **CursoResponse** = `{ id: number, nivelEducativoId: number, periodoAcademicoId: number, paralelo: string, profesorJefePersonaRolId: number }`

### `GET /api/academico/cursos/{id}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** **CursoResponse** = `{ id: number, nivelEducativoId: number, periodoAcademicoId: number, paralelo: string, profesorJefePersonaRolId: number }`

### `GET /api/academico/matriculas`
- **Roles:** ADMINISTRATIVO, DIRECTIVO, DOCENTE, INSPECTOR
- **Query:** `cursoId?`, `estudianteId?` (al menos uno; si faltan ambos, 422), `estado?` (EstadoMatricula)
- **Respuesta:** Lista de **MatriculaResponse** = `{ id: number, estudianteId: number, cursoId: number, estado: EstadoMatricula, motivo: string, fechaInicioVigencia: string, fechaTerminoVigencia: string }`
- **Nota:** APODERADO y ESTUDIANTE no pueden consultarla (ver pendientes).

### `POST /api/academico/matriculas`
- **Roles:** ADMINISTRATIVO
- **Body:** **CrearMatriculaRequest** = `{ estudianteId: number, cursoId: number, fechaInicioVigencia: string }`
- **Respuesta:** **MatriculaResponse** = `{ id: number, estudianteId: number, cursoId: number, estado: EstadoMatricula, motivo: string, fechaInicioVigencia: string, fechaTerminoVigencia: string }`

### `PATCH /api/academico/matriculas/{id}/cambiar-curso`
- **Roles:** ADMINISTRATIVO
- **Body:** **CambiarCursoRequest** = `{ nuevoCursoId: number, motivo: string }`
- **Respuesta:** **MatriculaResponse** = `{ id: number, estudianteId: number, cursoId: number, estado: EstadoMatricula, motivo: string, fechaInicioVigencia: string, fechaTerminoVigencia: string }`

### `PATCH /api/academico/matriculas/{id}/retirar`
- **Roles:** ADMINISTRATIVO
- **Body:** **RetirarMatriculaRequest** = `{ motivo: string }`
- **Respuesta:** — (sin cuerpo, 204)

### `POST /api/academico/niveles-educativos`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Body:** **CrearNivelEducativoRequest** = `{ nombre: string }`
- **Respuesta:** **NivelEducativoResponse** = `{ id: number, nombre: string }`

### `GET /api/academico/niveles-educativos`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** Lista de **NivelEducativoResponse** = `{ id: number, nombre: string }`

### `GET /api/academico/niveles-educativos/{id}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** **NivelEducativoResponse** = `{ id: number, nombre: string }`

### `POST /api/academico/periodos-academicos`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Body:** **CrearPeriodoAcademicoRequest** = `{ nombreAnio: string, fechaInicio: string, fechaTermino: string }`
- **Respuesta:** **PeriodoAcademicoResponse** = `{ id: number, nombreAnio: string, fechaInicio: string, fechaTermino: string, estado: EstadoPeriodo }`

### `GET /api/academico/periodos-academicos`
- **Roles:** cualquier usuario autenticado
- **Query:** `estado?` (ABIERTO | CERRADO)
- **Respuesta:** Lista de **PeriodoAcademicoResponse** = `{ id: number, nombreAnio: string, fechaInicio: string, fechaTermino: string, estado: EstadoPeriodo }`

### `GET /api/academico/periodos-academicos/{id}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** **PeriodoAcademicoResponse** = `{ id: number, nombreAnio: string, fechaInicio: string, fechaTermino: string, estado: EstadoPeriodo }`

### `POST /api/academico/periodos-academicos/{periodoId}/subperiodos`
- **Roles:** ADMINISTRATIVO, DIRECTIVO
- **Body:** **CrearSubperiodoRequest** = `{ nombre: string, fechaInicio: string, fechaTermino: string }`
- **Respuesta:** **SubperiodoAcademicoResponse** = `{ id: number, periodoAcademicoId: number, nombre: string, fechaInicio: string, fechaTermino: string, estado: EstadoPeriodo }`

### `GET /api/academico/periodos-academicos/{periodoId}/subperiodos`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** Lista de **SubperiodoAcademicoResponse** = `{ id: number, periodoAcademicoId: number, nombre: string, fechaInicio: string, fechaTermino: string, estado: EstadoPeriodo }`

### `PATCH /api/academico/periodos-academicos/{periodoId}/subperiodos/{id}/cerrar`
- **Roles:** DIRECTIVO
- **Body:** **CerrarSubperiodoRequest** = `{ cerradorPersonaRolId: number }`
- **Respuesta:** — (sin cuerpo, 204)

### `GET /api/academico/subperiodos-academicos/{id}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** **SubperiodoAcademicoResponse** = `{ id: number, periodoAcademicoId: number, nombre: string, fechaInicio: string, fechaTermino: string, estado: EstadoPeriodo }`


## Evaluaciones y notas — `/api/notas`

### `POST /api/notas/calificaciones`
- **Roles:** DOCENTE
- **Body:** **CrearCalificacionRequest** = `{ evaluacionId: number, estudianteId: number, resultado: number }`
- **Respuesta:** **CalificacionResponse** = `{ id: number, evaluacionId: number, estudianteId: number, resultado: number }`
- **Errores (422):** `resultado` fuera de 1.0–7.0 ("La nota debe estar entre 1.0 y 7.0"); subperiodo no ABIERTO (usar solicitud de excepción).

### `GET /api/notas/calificaciones`
- **Roles:** DOCENTE, DIRECTIVO
- **Query:** `evaluacionId` (obligatorio; 422 si falta)
- **Respuesta:** Lista de **CalificacionResponse** = `{ id: number, evaluacionId: number, estudianteId: number, resultado: number }`

### `GET /api/notas/calificaciones/{id}`
- **Roles:** DOCENTE, DIRECTIVO
- **Respuesta:** **CalificacionResponse**. 404 si no existe.

### `PATCH /api/notas/calificaciones/{id}`
- **Roles:** DOCENTE
- **Body:** **ModificarCalificacionRequest** = `{ resultado: number }`
- **Respuesta:** — (sin cuerpo, 204)

### `GET /api/notas/calificaciones/estudiante/{estudianteId}`
- **Roles:** DOCENTE, DIRECTIVO, APODERADO, ESTUDIANTE
- **Respuesta:** Lista de **CalificacionResponse** = `{ id: number, evaluacionId: number, estudianteId: number, resultado: number }`

### `GET /api/notas/evaluaciones`
- **Roles:** DOCENTE, DIRECTIVO
- **Query:** `asignacionDocenteId?`, `subperiodoAcademicoId?` (al menos uno; 422 si faltan ambos). Orden por fecha ascendente.
- **Respuesta:** Lista de **EvaluacionResponse** = `{ id: number, asignacionDocenteId: number, subperiodoAcademicoId: number, nombre: string, fecha: string, ponderacion: number }`

### `POST /api/notas/evaluaciones`
- **Roles:** DOCENTE
- **Errores (422):** `ponderacion` fuera de 1–100; `fecha` fuera del rango del subperiodo; subperiodo CERRADO.
- **Body:** **CrearEvaluacionRequest** = `{ asignacionDocenteId: number, subperiodoAcademicoId: number, nombre: string, fecha: string, ponderacion: number }`
- **Respuesta:** **EvaluacionResponse** = `{ id: number, asignacionDocenteId: number, subperiodoAcademicoId: number, nombre: string, fecha: string, ponderacion: number }`

### `GET /api/notas/evaluaciones/{id}`
- **Roles:** DOCENTE, DIRECTIVO, APODERADO, ESTUDIANTE
- **Respuesta:** **EvaluacionResponse** = `{ id: number, asignacionDocenteId: number, subperiodoAcademicoId: number, nombre: string, fecha: string, ponderacion: number }`

### `POST /api/notas/solicitudes-exception-calificacion`
- **Roles:** DOCENTE
- **Body:** **CrearSolicitudRequest** = `{ calificacionId: number, solicitantePersonaRolId: number, motivo: string, nuevoResultado: number }`
- **Respuesta:** **SolicitudResponse** = `{ id: number, calificacionId: number, solicitantePersonaRolId: number, aprobadorPersonaRolId: number, motivo: string, estado: string, nuevoResultado: number }`

### `GET /api/notas/solicitudes-exception-calificacion`
- **Roles:** DOCENTE, DIRECTIVO
- **Query:** `estado?` (EstadoSolicitud), `calificacionId?`. Más reciente primero; sin filtros devuelve todas.
- **Respuesta:** Lista de **SolicitudResponse** = `{ id: number, calificacionId: number, solicitantePersonaRolId: number, aprobadorPersonaRolId: number, motivo: string, estado: string, nuevoResultado: number }`

### `GET /api/notas/solicitudes-exception-calificacion/{id}`
- **Roles:** DOCENTE, DIRECTIVO
- **Respuesta:** **SolicitudResponse**. 404 si no existe.

### `PATCH /api/notas/solicitudes-exception-calificacion/{id}/aprobar`
- **Roles:** DIRECTIVO
- **Body:** **AprobarSolicitudRequest** = `{ aprobadorPersonaRolId: number }`
- **Respuesta:** **SolicitudResponse** = `{ id: number, calificacionId: number, solicitantePersonaRolId: number, aprobadorPersonaRolId: number, motivo: string, estado: string, nuevoResultado: number }`

### `PATCH /api/notas/solicitudes-exception-calificacion/{id}/rechazar`
- **Roles:** DIRECTIVO
- **Body:** **AprobarSolicitudRequest** = `{ aprobadorPersonaRolId: number }`
- **Respuesta:** **SolicitudResponse** = `{ id: number, calificacionId: number, solicitantePersonaRolId: number, aprobadorPersonaRolId: number, motivo: string, estado: string, nuevoResultado: number }`


## Anotaciones — `/api/anotaciones`

### `POST /api/anotaciones/anotaciones`
- **Roles:** DOCENTE, INSPECTOR
- **Body:** **CrearAnotacionRequest** = `{ estudianteId: number, autorPersonaRolId: number, categoria: CategoriaAnotacion, gravedad: GravedadAnotacion, descripcion: string }`
- **Respuesta:** **AnotacionResponse** = `{ id: number, estudianteId: number, autorPersonaRolId: number, categoria: CategoriaAnotacion, gravedad: GravedadAnotacion, descripcion: string, fechaCreacion: string, estado: EstadoAnotacion, motivoAnulacion: string }`

### `GET /api/anotaciones/anotaciones/{id}`
- **Roles:** DOCENTE, INSPECTOR, DIRECTIVO, APODERADO, ESTUDIANTE
- **Respuesta:** **AnotacionResponse** = `{ id: number, estudianteId: number, autorPersonaRolId: number, categoria: CategoriaAnotacion, gravedad: GravedadAnotacion, descripcion: string, fechaCreacion: string, estado: EstadoAnotacion, motivoAnulacion: string }`

### `PATCH /api/anotaciones/anotaciones/{id}`
- **Roles:** DOCENTE, INSPECTOR
- **Body:** **ModificarAnotacionRequest** = `{ modificadorPersonaRolId: number, descripcion: string }`
- **Respuesta:** — (sin cuerpo, 204)
- **Errores (422):** anotación ANULADA; descripción vacía; el actor no es DOCENTE o INSPECTOR activo. Registra auditoría `MODIFICAR`.

### `PATCH /api/anotaciones/anotaciones/{id}/anular`
- **Roles:** DOCENTE, INSPECTOR
- **Body:** **AnularAnotacionRequest** = `{ anuladorPersonaRolId: number, motivo: string }`
- **Respuesta:** — (sin cuerpo, 204)

### `GET /api/anotaciones/anotaciones/estudiante/{estudianteId}`
- **Roles:** DOCENTE, INSPECTOR, DIRECTIVO, APODERADO, ESTUDIANTE
- **Respuesta:** Lista de **AnotacionResponse** = `{ id: number, estudianteId: number, autorPersonaRolId: number, categoria: CategoriaAnotacion, gravedad: GravedadAnotacion, descripcion: string, fechaCreacion: string, estado: EstadoAnotacion, motivoAnulacion: string }`

### `GET /api/anotaciones/anotaciones`
- **Roles:** INSPECTOR, DIRECTIVO
- **Query:** `estado?` (VIGENTE|ANULADA), `categoria?`, `gravedad?`, `estudianteId?`, `desde?`/`hasta?` (AAAA-MM-DD), `page` (def. 0), `size` (def. 20, máx. 100)
- **Respuesta:** Pagina: { contenido: AnotacionResponse[], pagina, tamano, totalElementos, totalPaginas: number } con **AnotacionResponse** = `{ id: number, estudianteId: number, autorPersonaRolId: number, categoria: CategoriaAnotacion, gravedad: GravedadAnotacion, descripcion: string, fechaCreacion: string, estado: EstadoAnotacion, motivoAnulacion: string }`


## Mensajería — `/api/mensajeria`

### `POST /api/mensajeria/conversaciones/docente-apoderado`
- **Roles:** DOCENTE, APODERADO
- **Body:** **IniciarConversacionDocenteApoderadoRequest** = `{ docentePersonaId: number, docentePersonaRolId: number, apoderadoPersonaId: number, apoderadoPersonaRolId: number, estudianteId: number }`
- **Respuesta:** **ConversacionResponse** = `{ id: number, fechaInicio: string }`

### `GET /api/mensajeria/conversaciones/{id}`
- **Roles:** DOCENTE, APODERADO, ESTUDIANTE
- **Respuesta:** **ConversacionResponse** = `{ id: number, fechaInicio: string }`

### `GET /api/mensajeria/conversaciones/persona/{personaId}`
- **Roles:** DOCENTE, APODERADO, ESTUDIANTE
- **Respuesta:** Lista de **ConversacionResponse** = `{ id: number, fechaInicio: string }`

### `POST /api/mensajeria/conversaciones/{conversacionId}/mensajes`
- **Roles:** DOCENTE, APODERADO
- **Body:** **EnviarMensajeRequest** = `{ autorPersonaId: number, contenido: string }`
- **Respuesta:** **MensajeResponse** = `{ id: number, conversacionId: number, autorPersonaId: number, contenido: string, fechaEnvio: string, fechaUltimaModificacion: string }`

### `GET /api/mensajeria/conversaciones/{conversacionId}/mensajes`
- **Roles:** DOCENTE, APODERADO, ESTUDIANTE
- **Respuesta:** Lista de **MensajeResponse** = `{ id: number, conversacionId: number, autorPersonaId: number, contenido: string, fechaEnvio: string, fechaUltimaModificacion: string }`

### `PATCH /api/mensajeria/conversaciones/{conversacionId}/mensajes/{mensajeId}`
- **Roles:** DOCENTE, APODERADO
- **Body:** **EditarMensajeRequest** = `{ autorPersonaId: number, nuevoContenido: string }`
- **Respuesta:** — (sin cuerpo, 204)

### `POST /api/mensajeria/solicitudes-acceso-conversacion`
- **Roles:** INSPECTOR, DIRECTIVO
- **Body:** **CrearSolicitudAccesoRequest** = `{ conversacionId: number, solicitantePersonaRolId: number, motivo: string }`
- **Respuesta:** **SolicitudAccesoResponse** = `{ id: number, conversacionId: number, solicitantePersonaRolId: number, aprobadorPersonaRolId: number, motivo: string, estado: string, motivoRechazo: string }`

### `PATCH /api/mensajeria/solicitudes-acceso-conversacion/{id}/aprobar`
- **Roles:** DIRECTIVO
- **Body:** **ResolverSolicitudAccesoRequest** = `{ aprobadorPersonaRolId: number }`
- **Respuesta:** **SolicitudAccesoResponse** = `{ id: number, conversacionId: number, solicitantePersonaRolId: number, aprobadorPersonaRolId: number, motivo: string, estado: string, motivoRechazo: string }`

### `PATCH /api/mensajeria/solicitudes-acceso-conversacion/{id}/rechazar`
- **Roles:** DIRECTIVO
- **Body:** **RechazarSolicitudAccesoRequest** = `{ aprobadorPersonaRolId: number, motivo: string }`
- **Respuesta:** **SolicitudAccesoResponse** = `{ id: number, conversacionId: number, solicitantePersonaRolId: number, aprobadorPersonaRolId: number, motivo: string, estado: string, motivoRechazo: string }`

### `GET /api/mensajeria/solicitudes-acceso-conversacion/{id}/mensajes`
- **Roles:** INSPECTOR, DIRECTIVO
- **Respuesta:** Lista de **MensajeResponse** = `{ id: number, conversacionId: number, autorPersonaId: number, contenido: string, fechaEnvio: string, fechaUltimaModificacion: string }`


## Comunicaciones — `/api/comunicaciones`

### `POST /api/comunicaciones/comunicados`
- **Roles:** DIRECTIVO, DOCENTE
- **Body:** **CrearComunicadoRequest** = `{ emisorPersonaRolId: number, tipoAlcance: TipoAlcanceComunicado, cursoId: number, nivelEducativoId: number, asunto: string, contenido: string }`
- **Respuesta:** **ComunicadoResponse** = `{ id: number, emisorPersonaRolId: number, tipoAlcance: TipoAlcanceComunicado, cursoId: number, nivelEducativoId: number, asunto: string, contenido: string, fechaPublicacion: string }`

### `GET /api/comunicaciones/comunicados/{id}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** **ComunicadoResponse** = `{ id: number, emisorPersonaRolId: number, tipoAlcance: TipoAlcanceComunicado, cursoId: number, nivelEducativoId: number, asunto: string, contenido: string, fechaPublicacion: string }`

### `POST /api/comunicaciones/notificaciones`
- **Roles:** no expuesto (uso interno)
- **Body:** **CrearNotificacionRequest** = `{ destinatarioPersonaId: number, tipoEvento: string, entidadOrigenTipo: string, entidadOrigenId: number, contenido: string }`
- **Respuesta:** **NotificacionResponse** = `{ id: number, destinatarioPersonaId: number, tipoEvento: string, contenido: string, estado: string, fechaCreacion: string, fechaLectura: string }`

### `PATCH /api/comunicaciones/notificaciones/{id}/marcar-leida`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** — (sin cuerpo, 204)

### `GET /api/comunicaciones/notificaciones/destinatario/{destinatarioPersonaId}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** Lista de **NotificacionResponse** = `{ id: number, destinatarioPersonaId: number, tipoEvento: string, contenido: string, estado: string, fechaCreacion: string, fechaLectura: string }`


## Calendario y reuniones — `/api/calendario`

### `GET /api/calendario/calendario`
- **Roles:** cualquier usuario autenticado
- **Query:** `desde`, `hasta`
- **Respuesta:** Lista de **CalendarioItemResponse** = `{ tipo: TipoItemCalendario, id: number, titulo: string, subtipo: string, estado: string, fecha: string, horaInicio: string, horaTermino: string }`

### `POST /api/calendario/eventos-institucionales`
- **Roles:** DIRECTIVO, ADMINISTRATIVO
- **Body:** **CrearEventoInstitucionalRequest** = `{ tipo: TipoEventoInstitucional, fecha: string, descripcion: string }`
- **Respuesta:** **EventoInstitucionalResponse** = `{ id: number, tipo: TipoEventoInstitucional, fecha: string, descripcion: string }`

### `GET /api/calendario/eventos-institucionales`
- **Roles:** cualquier usuario autenticado
- **Query:** `desde`, `hasta`
- **Respuesta:** Lista de **EventoInstitucionalResponse** = `{ id: number, tipo: TipoEventoInstitucional, fecha: string, descripcion: string }`

### `POST /api/calendario/reuniones`
- **Roles:** DOCENTE, INSPECTOR, DIRECTIVO
- **Body:** **CrearReunionRequest** = `{ tipo: TipoReunion, fecha: string, horaInicio: string, horaTermino: string, convocantePersonaRolId: number, lugarModalidad: string, cursoId: number, participantesPersonaIds: number[] }`
- **Respuesta:** **ReunionResponse** = `{ id: number, tipo: TipoReunion, fecha: string, horaInicio: string, horaTermino: string, convocantePersonaRolId: number, estado: EstadoReunion, lugarModalidad: string }`

### `GET /api/calendario/reuniones/{id}`
- **Roles:** cualquier usuario autenticado
- **Respuesta:** **ReunionResponse** = `{ id: number, tipo: TipoReunion, fecha: string, horaInicio: string, horaTermino: string, convocantePersonaRolId: number, estado: EstadoReunion, lugarModalidad: string }`

### `PATCH /api/calendario/reuniones/{id}/realizar`
- **Roles:** DOCENTE, INSPECTOR, DIRECTIVO
- **Respuesta:** — (sin cuerpo, 204)

### `PATCH /api/calendario/reuniones/{id}/cancelar`
- **Roles:** DOCENTE, INSPECTOR, DIRECTIVO
- **Respuesta:** — (sin cuerpo, 204)

### `GET /api/calendario/reuniones`
- **Roles:** cualquier usuario autenticado
- **Query:** `desde`, `hasta`
- **Respuesta:** Lista de **ReunionResponse** = `{ id: number, tipo: TipoReunion, fecha: string, horaInicio: string, horaTermino: string, convocantePersonaRolId: number, estado: EstadoReunion, lugarModalidad: string }`


## Auditoría — `/api/auditoria`

### `POST /api/auditoria/auditoria`
- **Roles:** no expuesto (uso interno)
- **Body:** **CrearRegistroAuditoriaRequest** = `{ personaId: number, rolActivoPersonaRolId: number, accion: string, entidadAfectadaTipo: string, entidadAfectadaId: number, valorAnterior: string, valorNuevo: string, motivo: string }`
- **Respuesta:** **RegistroAuditoriaResponse** = `{ id: number, personaId: number, rolActivoPersonaRolId: number, fecha: string, accion: string, entidadAfectadaTipo: string, entidadAfectadaId: number, valorAnterior: string, valorNuevo: string, motivo: string }`

### `GET /api/auditoria/auditoria`
- **Roles:** DIRECTIVO
- **Query:** `entidadTipo`, `entidadId`, `personaId`
- **Respuesta:** Lista de **RegistroAuditoriaResponse** = `{ id: number, personaId: number, rolActivoPersonaRolId: number, fecha: string, accion: string, entidadAfectadaTipo: string, entidadAfectadaId: number, valorAnterior: string, valorNuevo: string, motivo: string }`


## Particularidades y deuda técnica del backend (importante para el frontend)

1. ~~`SubperiodoAcademicoResponse.fechatermino`~~ **Corregido:** ahora es `fechaTermino`.
2. **La ruta de solicitudes de nota** se llama `/solicitudes-exception-calificacion` (con "exception", no "excepcion").
3. **`rechazar` en notas** recibe el mismo body que aprobar y no pide motivo (mensajería sí lo pide).
4. **El actor viaja en el body** (`personaRolId` del que actúa). Por ahora el backend no comprueba que coincida con el del token: la interfaz debe enviar siempre el del usuario autenticado.
5. **Conversaciones:** `ConversacionResponse` solo trae `id` y `fechaInicio`; aún no incluye los participantes.
6. **WebSocket (chat en vivo):** STOMP sobre SockJS en `/ws-mensajeria`, suscripción a `/topic/conversaciones/{id}`. **El gateway todavía no enruta ni autentica este canal**: pendiente para la pantalla de mensajería.
7. **CORS:** el gateway aún no permite el origen del frontend (`localhost:5173` o `localhost:4200`): pendiente para el primer login desde el navegador.
8. **No existen todavía** endpoints para: listar estudiantes, `POST /auth/refresh`, ni consultas filtradas por persona en el calendario. Si una pantalla los necesita, hay que agregarlos al backend primero.
9. **Headers de identidad:** el gateway agrega `X-Persona-Id` y `X-Persona-Roles` desde el JWT (el frontend no los envía; se descartan si los manda). Hoy los usan `GET /personas/{id}` y la auditoría de matrículas; el resto de los actores sigue viajando en el body.
10. **Sin comprobación de propiedad:** APODERADO y ESTUDIANTE pueden pedir notas y anotaciones de cualquier `estudianteId`, y no pueden leer matrículas (ni, por tanto, el curso de su pupilo).

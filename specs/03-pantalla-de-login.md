# Spec: Notificaciones

**Rol(es):** todos
**Ruta:** campana en la cabecera y `/notificaciones`
**Objetivo:** que la persona vea qué le llegó (anotaciones, notas, mensajes, avisos) y marque lo leído.
**Viabilidad:** ⚠️ Parcial. Funciona la lista y el marcar leída. La separación por rol y la navegación al elemento de origen dependen de B13.

## Qué ve y qué puede hacer
- **Campana** con contador de notificaciones `ENVIADA` (sin leer). Al abrirla muestra las últimas 5 y el enlace **Ver todas**.
- **`/notificaciones`:** lista con las más recientes primero; cada una muestra el `contenido`, la fecha relativa ("hace 2 horas") y un punto con texto accesible para las no leídas.
- **Marcar leída:** al abrir una notificación y con un botón **Marcar como leída**. Si no hay origen enlazable, solo se marca.
- **Marcar todas como leídas:** botón que repite el `PATCH` por cada no leída de las que están cargadas, de a pocas a la vez (no existe endpoint masivo). Para el alcance del proyecto no se implementa una versión masiva en el backend.
- **Separadas por rol (objetivo):** cada rol ve solo las notificaciones que le corresponden (el Docente las de docente, el Apoderado las de apoderado). Hoy esto no se puede hacer en el frontend, porque la notificación no indica a qué rol va dirigida; ver B13. **Mientras B13 no exista, se muestran todas las de la persona con cualquier rol activo.**
- **Actualización:** se vuelve a consultar cada 60 segundos mientras la pestaña está visible, y al volver a enfocarla.

## Endpoints (solo los del contrato, `docs/api-contrato.md`)
| Acción | Endpoint | Notas |
|---|---|---|
| Listar | `GET /api/comunicaciones/notificaciones/destinatario/{destinatarioPersonaId}` | Usa el `personaId` de la sesión. Devuelve `{ id, destinatarioPersonaId, tipoEvento, contenido, estado, fechaCreacion, fechaLectura }` |
| Marcar leída | `PATCH /api/comunicaciones/notificaciones/{id}/marcar-leida` | 204 sin cuerpo |

## Reglas de negocio que aplican
- `EstadoNotificacion`: `ENVIADA` (sin leer) y `LEIDA`.
- Las notificaciones las crea el sistema; el frontend nunca las crea (`POST` no expuesto).
- Hoy las notificaciones pertenecen a la **persona** (`destinatarioPersonaId`), no al rol. La decisión de producto es separarlas por rol, lo que exige que la notificación guarde el rol destinatario (B13). El contador de la campana cuenta solo las del rol activo cuando exista esa información.

## Estados
- **Cargando:** esqueleto de tres filas.
- **Vacío:** "No tienes notificaciones nuevas. Cuando haya novedades de tus cursos, las verás aquí".
- **Error:** "No pudimos cargar tus notificaciones", con **Reintentar**. Un fallo del refresco automático no muestra aviso; solo mantiene la lista anterior.
- **Sin permiso (403):** no aplica.
- **Validaciones del formulario:** no aplica.

## Diseño
- Referencia visual: lista simple sobre tarjeta blanca, icono `bell` y `message-circle`/`book-open`/`sige-anotacion` según `tipoEvento` cuando se reconozca; si no, `info`.
- Responsive: en móvil la campana lleva directo a `/notificaciones`; en escritorio abre un panel (CDK overlay).
- Accesibilidad: el contador se anuncia ("3 notificaciones sin leer") y el panel se cierra con Escape.

## Criterios de aceptación
- [ ] El contador refleja las `ENVIADA` y baja al marcar una como leída.
- [ ] Marcar leída funciona desde el panel y desde `/notificaciones`.
- [ ] El refresco cada 60 segundos no parpadea ni pierde la posición de lectura.
- [ ] Las no leídas se distinguen sin depender solo del color.
- [ ] (Cuando exista B13) Al cambiar de rol, la lista y el contador cambian a las del nuevo rol.
- [ ] Probado contra el backend real con un usuario que tenga notificaciones.

## Pendientes de backend detectados
- **B13:** `NotificacionResponse` no trae `entidadOrigenTipo` ni `entidadOrigenId` (no se puede abrir el elemento de origen) ni el rol destinatario, por ejemplo `destinatarioPersonaRolId` (no se pueden separar por rol). Hay que agregar los tres campos y un filtro por rol al listado.
- **`tipoEvento` sin catálogo:** hay que conocer sus valores para elegir icono y texto; mientras tanto se muestra `contenido` tal cual.
- No existe notificación en tiempo real (push); se usa consulta periódica.
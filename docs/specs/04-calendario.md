# Spec: Calendario (solo lectura)

**Rol(es):** todos
**Ruta:** `/calendario`
**Objetivo:** ver en un solo lugar las reuniones, evaluaciones, eventos institucionales y cierres académicos.
**Viabilidad:** ✅ Lista para implementar la vista. La gestión (crear, realizar y cancelar reuniones, crear eventos) queda como **fase 2**. La privacidad por persona depende de B18.

## Qué ve y qué puede hacer
- **Vista mes** (escritorio) y **vista agenda** de lista por día (móvil). Cambio de mes con flechas y botón **Hoy**.
- Cada ítem muestra icono, título, hora (si la tiene) y estado. Los tipos se distinguen por icono y texto, no solo por color:
  - `REUNION`: `users`
  - `EVALUACION`: `clipboard-list`
  - `EVENTO_INSTITUCIONAL`: `calendar-days`
  - `CIERRE_SUBPERIODO` y `CIERRE_PERIODO`: `lock`
- **Filtros** por tipo de ítem (casillas con las cinco categorías), sin nueva petición.
- **Detalle** de un ítem en un panel. Para una reunión se consulta `GET /reuniones/{id}` y se muestra tipo, fecha, horario, lugar o modalidad, convocante (con nombre) y estado. Los demás tipos muestran lo que trae el propio ítem.
- **Día no lectivo:** los eventos `DIA_NO_LECTIVO` marcan el día completo con el texto "Día no lectivo".
- **Privacidad interina:** mientras el backend no filtre por persona (B18), el **Apoderado y el Estudiante no ven los ítems de tipo `REUNION`**, para no mostrar reuniones ajenas. Ven evaluaciones, eventos institucionales y cierres.

## Fase 2 (fuera de esta spec, no se implementa ahora)
- Crear reunión, realizar y cancelar (Docente, Inspector, Directivo). Requiere un buscador de personas para elegir participantes (B17).
- Crear evento institucional (Directivo y Administrativo).
- Cuando se aborde, solo podrá realizar o cancelar quien convocó la reunión (el backend responde 403 si no).

## Endpoints (solo los del contrato, `docs/api-contrato.md`)
| Acción | Endpoint | Notas |
|---|---|---|
| Ver todo | `GET /api/calendario/calendario?desde&hasta` | Máximo 366 días; devuelve `{ tipo, id, titulo, subtipo, estado, fecha, horaInicio, horaTermino }` |
| Detalle de reunión | `GET /api/calendario/reuniones/{id}` | Solo para roles que ven reuniones |

## Reglas de negocio que aplican
- El rango de consulta no puede superar **366 días**: la vista mes consulta solo el mes visible, más un margen de una semana a cada lado.
- Los **cierres** de subperiodo y periodo aparecen solo después de cerrarse.
- `TipoReunion`: `APODERADO_DOCENTE`, `CURSO`, `INSTITUCIONAL`, `CONSEJO_PROFESORES`, `CONVIVENCIA_DISCIPLINARIA`. `EstadoReunion`: `PROGRAMADA`, `REALIZADA`, `CANCELADA`. Las canceladas se muestran tachadas y con el texto "Cancelada".
- Un ítem sin hora se muestra como de día completo.

## Estados
- **Cargando:** esqueleto de la cuadrícula del mes (o de las filas de la agenda).
- **Vacío:** mes sin ítems: "No hay nada agendado este mes".
- **Error:** "No pudimos cargar el calendario", con **Reintentar**; si falla solo el detalle de una reunión, el aviso aparece en el panel y el calendario sigue visible.
- **Sin permiso (403):** no aplica a la vista.
- **Validaciones del formulario:** no aplica (solo lectura).

## Diseño
- Referencia visual: cuadrícula sobria tipo agenda, con el día de hoy marcado por borde azul tinta; los cierres dicen "Cierre de …" con candado.
- Responsive: agenda por día en móvil, mes en escritorio; el detalle es un panel lateral (escritorio) o pantalla completa (móvil).
- Accesibilidad: la cuadrícula se recorre con las flechas del teclado y cada día anuncia su cantidad de ítems; los filtros son casillas con etiqueta.

## Criterios de aceptación
- [ ] Un usuario de cada rol ve el mes actual con los tipos de ítem que le corresponden.
- [ ] Apoderado y Estudiante no ven ítems de tipo `REUNION`.
- [ ] Cambiar de mes consulta solo el rango visible y nunca pide más de 366 días.
- [ ] Los filtros por tipo ocultan y muestran ítems sin nueva petición.
- [ ] El detalle de una reunión muestra al convocante con su nombre, no con un id.
- [ ] Los eventos `DIA_NO_LECTIVO` y las reuniones canceladas se distinguen por texto, no solo por color.
- [ ] Probado contra el backend real con un usuario de cada rol.

## Pendientes de backend detectados
- **B18:** filtrar el calendario por persona (participante o convocante). Es un tema de privacidad: hoy cualquier usuario autenticado recibe todos los ítems. Cuando exista, se quita la regla interina para Apoderado y Estudiante.
- **B17:** buscador de personas, necesario para la fase 2.
- Las respuestas de reunión no incluyen participantes ni curso.
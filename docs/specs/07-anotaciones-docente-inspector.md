# Spec: Anotaciones del estudiante (Docente e Inspector)

**Rol(es):** DOCENTE e INSPECTOR crean, modifican y anulan; DIRECTIVO solo lee
**Ruta:** `/anotaciones` (elegir curso y estudiante) y `/anotaciones/estudiante/:estudianteId` (ficha de anotaciones)
**Objetivo:** registrar una observación positiva, negativa o académica sobre un estudiante, corregir su texto y anularla con motivo cuando corresponda.
**Viabilidad:** ⚠️ Parcial. La ficha por estudiante se puede implementar ya (crea, modifica, anula y lista). **Llegar al estudiante depende de B4 y B5** (cursos y estudiantes de un curso). El Inspector además puede llegar desde la bandeja (spec 08).

## Qué ve y qué puede hacer
- **`/anotaciones` (Docente):** lista sus cursos (desde sus asignaciones vigentes); al elegir uno, aparece la lista de estudiantes con buscador por nombre; al elegir un estudiante se abre su ficha.
- **`/anotaciones` (Inspector):** buscador de curso y estudiante (mismo flujo, con todos los cursos). Además puede abrir la ficha desde la bandeja (spec 08).
- **Ficha del estudiante:**
  - Encabezado con avatar, nombre completo y curso.
  - Línea de tiempo de anotaciones, de la más nueva a la más antigua: categoría, gravedad (si tiene), descripción, autor (con nombre), fecha y estado.
  - Filtros por categoría y por estado (`VIGENTE`, `ANULADA`); por defecto se ven las vigentes.
  - Botón **Nueva anotación**.
- **Nueva anotación:** categoría (`POSITIVA`, `NEGATIVA`, `ACADEMICA`); **gravedad** (`LEVE`, `GRAVE`, `GRAVISIMA`) que aparece solo si la categoría es `NEGATIVA` y es obligatoria; descripción.
- **Modificar:** solo la descripción, y solo en anotaciones `VIGENTE`. El Docente puede modificar y anular **solo las suyas**; el Inspector, por su rol de supervisión, **las de cualquiera**.
- **Anular:** diálogo que pide el motivo y avisa "La anotación quedará anulada y se conservará con su motivo. No se puede deshacer". Las anuladas se muestran atenuadas, con el texto "Anulada" y su motivo.
- **Directivo:** ve la ficha en solo lectura (sin botones de crear, modificar ni anular).

## Endpoints (solo los del contrato, `docs/api-contrato.md`)
| Acción | Endpoint | Notas |
|---|---|---|
| Crear | `POST /api/anotaciones/anotaciones` | `{ estudianteId, autorPersonaRolId, categoria, gravedad, descripcion }`; `autorPersonaRolId` = rol activo |
| Listar por estudiante | `GET /api/anotaciones/anotaciones/estudiante/{estudianteId}` | Todas, vigentes y anuladas; el filtro se hace en el cliente |
| Ver una | `GET /api/anotaciones/anotaciones/{id}` | |
| Modificar | `PATCH /api/anotaciones/anotaciones/{id}` | `{ descripcion }`, 204 |
| Anular | `PATCH /api/anotaciones/anotaciones/{id}/anular` | `{ anuladorPersonaRolId, motivo }`, 204 |
| Mis cursos (Docente) | `GET /api/academico/asignaciones-docente?docentePersonaRolId=` y `GET /api/academico/cursos/{id}` | Con caché |
| Cursos y estudiantes de un curso | **no existen** (B4, B5) | |
| Nombre del estudiante | `GET /estudiantes/estudiantes/{id}` → `GET /identidad/persona-roles/{id}` → `GET /identidad/personas/{id}` | `PersonasService`, con caché |

## Reglas de negocio que aplican
- **Confirmado en el backend (ms-anotaciones):**
  - La **gravedad es obligatoria si la categoría es `NEGATIVA` y está prohibida en las demás** (422 en ambos casos).
  - Solo un `PersonaRol` **activo** con rol `DOCENTE` o `INSPECTOR` puede crear y anular (422 con el motivo).
  - Anular exige un `motivo` no vacío y no se puede anular una ya anulada (422).
  - La descripción admite hasta **1000 caracteres** y el motivo de anulación hasta **500**.
- El backend **no impide** que cualquier Docente o Inspector modifique o anule una anotación de otra persona, ni que se **modifique una `ANULADA`**, ni registra auditoría al modificar. La interfaz se adelanta con esta regla de producto: **Modificar** solo en las `VIGENTE`; **Modificar** y **Anular** los ve el autor de la anotación y **cualquier Inspector** (supervisión); el Directivo no los ve. Esto es una restricción de interfaz, no de seguridad.
- Una anotación no se borra nunca; se anula con motivo y queda en el historial.
- Las anotaciones de categoría `NEGATIVA` **no usan el rojo de alerta**: ese color es solo para errores, notas bajo 4,0 y acciones destructivas. Se distinguen por icono y texto.

## Estados
- **Cargando:** esqueleto de la línea de tiempo (y de las listas de cursos y estudiantes).
- **Vacío:** ficha sin anotaciones: "Este estudiante aún no tiene anotaciones" y el botón **Nueva anotación**. Con el filtro aplicado y sin resultados: "No hay anotaciones con esos filtros" y **Quitar filtros**. Curso sin estudiantes: "Este curso aún no tiene estudiantes matriculados".
- **Error:** "No pudimos cargar las anotaciones", con **Reintentar**. Un error al crear, modificar o anular se muestra en el diálogo, que conserva lo escrito. Un 422 muestra el `mensaje` del backend.
- **Sin permiso (403):** "No tienes permiso para registrar anotaciones".
- **Validaciones del formulario:**
  - Categoría obligatoria: "Elige una categoría".
  - Gravedad obligatoria si es `NEGATIVA`: "Indica la gravedad".
  - Descripción obligatoria y de hasta 1000 caracteres, con contador visible desde los 900 ("930 de 1000").
  - Motivo de anulación obligatorio y de hasta 500 caracteres ("Cuéntanos por qué se anula").
  - Al cambiar la categoría a una que no es `NEGATIVA`, la gravedad se limpia y se oculta.

## Diseño
- Referencia visual: línea de tiempo vertical con renglones finos de cuaderno; cada anotación en una tarjeta blanca con borde. Iconos: `sige-anotacion` para el título de la ficha y la acción **Nueva anotación**; `circle-check` para positiva, `triangle-alert` para negativa y `book-open` para académica.
- Gravedad como insignia con texto ("Leve", "Grave", "Gravísima"); la intensidad se marca con el texto y el peso de la insignia, no con rojo.
- Responsive: escritorio primero (el Docente e Inspector trabajan en computador); en móvil, una columna con el formulario a pantalla completa.
- Accesibilidad: las insignias llevan texto, el diálogo de anulación atrapa el foco, el contador de caracteres se anuncia con `aria-live`.

## Criterios de aceptación
- [ ] Un Docente o Inspector crea una anotación `POSITIVA` sin gravedad y una `NEGATIVA` con gravedad, y ambas aparecen en la ficha.
- [ ] La gravedad solo se ve y se exige para `NEGATIVA`; al cambiar de categoría se limpia.
- [ ] Una descripción de más de 1000 caracteres no se envía y muestra el error.
- [ ] Modificar solo está disponible en anotaciones `VIGENTE`; el Docente lo ve solo en las suyas y el Inspector en todas.
- [ ] Anular pide motivo, la anotación pasa a "Anulada" con su motivo y no puede volver a editarse.
- [ ] Un Directivo ve la ficha sin botones de crear, modificar ni anular.
- [ ] Las anotaciones negativas no usan el rojo de alerta.
- [ ] Probado contra el backend real con un Docente, un Inspector y un Directivo.

## Pendientes de backend detectados
- **B4 y B5:** listar cursos y los estudiantes de un curso, para llegar a la ficha.
- **Modificar sin controles:** `PATCH /anotaciones/{id}` no valida el estado (permite editar una `ANULADA`), no valida quién modifica y no registra auditoría. Debería exigir `VIGENTE`, recibir el actor y auditar.
- **Anular sin control de autoría:** cualquier Docente o Inspector puede anular una anotación ajena. La regla de producto es que el Docente solo toque las suyas y el Inspector las de cualquiera, por lo que el backend debería aplicarla (hoy lo hace solo la interfaz).
- **Actor en el body (B20):** `autorPersonaRolId` y `anuladorPersonaRolId` deberían salir del token.
# SPEC 12 — Calificaciones del docente

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 05, SPEC 06, SPEC 07, SPEC 10, SPEC 11
> **Fecha:** 2026-12-21
> **Objetivo:** Que el DOCENTE, desde una evaluación de su lista, vea a los estudiantes del curso con su nota y cargue o modifique las notas con el teclado, guardando solo las filas cambiadas.

## Por qué esta spec

Es la primera pantalla que escribe muchas filas a la vez sin un endpoint por lote. Introduce el patrón de guardado por filas: se envían solo los cambios, con límite de concurrencia, y cada fila muestra su resultado. El backend no comprueba que la evaluación sea del docente del token: la interfaz solo abre evaluaciones de asignaciones propias y lo que falta queda en `docs/pendientes-backend.md`. Las solicitudes de excepción para subperiodos cerrados son la SPEC 13.

## Alcance

**Dentro:**

- Agregar a `core/notas/notas.models.ts` los modelos `Calificacion`, `CrearCalificacionRequest`, `ModificarCalificacionRequest` y las constantes de nota.
- Ampliar `NotasService` con `evaluacion(id)`, `calificaciones(evaluacionId)`, `crearCalificacion(datos)` y `modificarCalificacion(id, resultado)`. Ningún body lleva `personaRolId`.
- Crear `shared/nota.ts`: leer lo escrito (coma o punto) y formatear con coma y un decimal ("5,5", "5,0").
- Funciones puras en `features/evaluaciones/calificaciones/`: `filas-calificacion.ts` (une matrículas y calificaciones) y `cambios-calificacion.ts` (valida filas y arma las operaciones POST/PATCH).
- Página `/evaluaciones/:evaluacionId/calificaciones` (`features/evaluaciones/calificaciones/`), ruta hija del `Shell` con `rolGuard('DOCENTE')`, `salidaSinGuardarGuard` y título "Calificaciones · SIGE Escolar".
- En la lista de la SPEC 11, una columna con el enlace **Calificar** (subperiodo ABIERTO) o **Ver notas** (CERRADO) por evaluación, en la tabla y en las tarjetas.
- Estados cargando, vacío, error con **Reintentar**, sin permiso, evaluación no encontrada y fila sin nombre con reintento propio.
- Anotar en `docs/pendientes-backend.md` lo que falta (ver paso 1).

**Fuera de alcance (para otras specs):**

- Solicitudes de excepción para subperiodos cerrados (SPEC 13).
- Promedios finales, por subperiodo o por estudiante.
- Borrar una calificación (no hay endpoint).
- Importar notas desde una planilla.
- Modificar o eliminar evaluaciones.
- Ver notas como DIRECTIVO, APODERADO o ESTUDIANTE.
- Ordenar o buscar estudiantes por nombre (no hay endpoint; pendiente ya anotado en SPEC 10).
- Borradores guardados en el navegador.

## Modelo de datos

```ts
// core/notas/notas.models.ts — se agrega, refleja docs/api-contrato.md
export interface Calificacion { id: number; evaluacionId: number; estudianteId: number; resultado: number; }
export interface CrearCalificacionRequest { evaluacionId: number; estudianteId: number; resultado: number; }
export interface ModificarCalificacionRequest { resultado: number; }

export const NOTA_MIN = 1.0;
export const NOTA_MAX = 7.0;
export const NOTA_DECIMALES = 1;     // DECIMAL(2,1) en la migración V1 de ms-evaluaciones-notas
export const NOTA_APROBACION = 4.0;  // bajo este valor se marca en rojo de alerta
```

```ts
// features/evaluaciones/calificaciones/filas-calificacion.ts
export type EstadoFila = 'sin-cambios' | 'cambiada' | 'guardando' | 'guardada' | 'error';

export interface FilaCalificacion {
  estudianteId: number;
  calificacionId: number | null;   // null si aún no tiene nota
  guardada: number | null;         // nota del servidor
  texto: string;                   // lo escrito en el campo
  estado: EstadoFila;
  error: string | null;            // mensaje bajo el campo
}

// Estudiantes con nota en la evaluación pero sin matrícula ACTIVA en el curso: solo lectura.
export interface NotaSinMatricula { estudianteId: number; resultado: number; }
```

Endpoints (solo los del contrato):

| Acción | Endpoint | Respuesta |
| --- | --- | --- |
| Evaluación | `GET /api/notas/evaluaciones/{id}` | `Evaluacion` |
| Calificaciones | `GET /api/notas/calificaciones?evaluacionId=` | `Calificacion[]` |
| Crear | `POST /api/notas/calificaciones` | `Calificacion` (409 si ya existe) |
| Modificar | `PATCH /api/notas/calificaciones/{id}` | 204 |
| Oferta del docente | `cargarOfertaAsignaciones` (SPEC 11) | `OfertaAsignaciones` |
| Subperiodos del año | `GET /api/academico/periodos-academicos/{periodoId}/subperiodos` | `SubperiodoAcademico[]` |
| Estudiantes del curso | `GET /api/academico/matriculas?cursoId=&estado=ACTIVA` | `Matricula[]` |
| Nombre de estudiante | Cadena de SPEC 07 (`PersonasService.porEstudianteId`) | `NombrePersona` |

URL:

| Página | URL | Valores |
| --- | --- | --- |
| `/evaluaciones/:evaluacionId/calificaciones` | `evaluacionId` (ruta) | id de una evaluación de una asignación ofrecida al docente |
| | `asignacion`, `subperiodo` (query) | solo para volver a la lista; se corrigen con los de la evaluación |

Reglas de carga y acceso:

- Orden: `GET /evaluaciones/{id}` y `cargarOfertaAsignaciones` en paralelo. Si la asignación de la evaluación no está en la oferta, se trata como no encontrada.
- Luego, en paralelo: subperiodos del año de la asignación (se busca el de la evaluación), matrículas ACTIVA del curso de la asignación y calificaciones de la evaluación.
- **No encontrada:** `evaluacionId` mal formado, 404, asignación no ofrecida o subperiodo que no pertenece al año de la asignación. Muestra "No encontramos esta evaluación" con el enlace **Ir a evaluaciones** (`/evaluaciones`).
- Si `asignacion` o `subperiodo` faltan o no coinciden con los de la evaluación, la URL se corrige con `replaceUrl`. Mandan los de la evaluación.

Reglas de la pantalla:

- Encabezado: enlace **Volver a evaluaciones** (`/evaluaciones?asignacion=&subperiodo=`), título con el nombre de la evaluación y una línea "Matemática · 1° Medio A · 1er semestre · 15-04-2026 · 30 %".
- Progreso en texto neutro: "28 de 40 estudiantes con nota".
- Los estudiantes se muestran **en el orden de las matrículas**, sin reordenar.
- Escritorio: tabla con `<caption>` ("Notas de Prueba 1, Matemática · 1° Medio A") y columnas Estudiante (avatar y nombre), Nota y Estado. Densa: sin espacio vertical extra, pensada para 40 filas.
- Móvil: una fila por estudiante con avatar, nombre, campo y estado, en una columna, controles de al menos 44 px.
- Bajo la lista, si hay calificaciones de estudiantes sin matrícula ACTIVA en el curso: sección "Estudiantes sin matrícula activa con nota" con nombre y nota, sin campo.
- **Subperiodo CERRADO:** aviso con icono `lock` y el texto "Este subperiodo está cerrado. Puedes revisar las notas, pero no modificarlas." Las notas se muestran como texto, sin campos ni **Guardar**. No depende solo del color.

Reglas de nombres:

- Al cargar, se encolan los nombres de **todos** los estudiantes en orden de matrícula, con `crearLimitador(4)` y la caché de SPEC 07. Volver a la pantalla no repite peticiones.
- Mientras el nombre carga, la fila muestra el esqueleto de `PersonaNombre` y su campo está **deshabilitado**.
- Si el nombre falla: "No pudimos cargar el nombre" con **Reintentar** solo de esa fila; el campo sigue deshabilitado. Una nota guardada se ve igual.
- Al salir de la pantalla se cancelan los nombres pendientes.

Reglas del campo de nota:

- `input type="text"` con `inputmode="decimal"`, etiquetado con el nombre del estudiante ("Nota de Ana Pérez" vía `aria-labelledby`). El mensaje de error se asocia con `aria-describedby`.
- Acepta coma o punto: "5", "5,5", "5.5". Se recorta el espacio. Al salir del campo, un valor válido se normaliza a "5,0" / "5,5".
- Validación (al salir del campo y al guardar):
  - Formato no numérico: "Escribe un número, por ejemplo 5,5".
  - Más de un decimal: "Usa un decimal como máximo, por ejemplo 5,5".
  - Fuera de rango: "La nota debe estar entre 1,0 y 7,0".
  - Vaciar una nota guardada: "Una nota guardada no se puede borrar. Escribe otra nota o deshaz el cambio."
  - Vacío sin nota guardada: válido, no se envía.
- Una fila está **cambiada** si el valor leído difiere de la nota guardada ("5" y "5,0" no cuentan como cambio).
- Teclado: **Enter** lleva el foco a la nota del estudiante siguiente; **Shift+Enter** a la anterior; en la última fila, Enter va a **Guardar**. **Escape** restaura la nota guardada de la fila. Enter nunca guarda. Tab sigue el orden natural.
- Notas bajo 4,0 (guardadas o escritas válidas) usan el rojo de alerta y la etiqueta visible "Bajo 4,0". Nunca solo color.
- La columna Estado muestra texto: vacío (sin cambios), "Sin guardar", "Guardando…", "Guardada" o el error.

Reglas de guardado:

- Barra de acciones al pie, fija en móvil, con "3 cambios sin guardar" y **Guardar**. No se guarda solo.
- Sin cambios, **Guardar** muestra "No hay notas nuevas ni modificadas" en la región `aria-live` y no envía nada.
- Si alguna fila es inválida, **no se envía ninguna**: resumen "Revisa 2 notas antes de guardar" (`role="alert"`) y foco en la primera fila con error.
- Si todo es válido: POST para filas sin `calificacionId`, PATCH para las que lo tienen, con `crearLimitador(4)`. Mientras guarda, **Guardar** queda deshabilitado con "Guardando…" y los campos en solo lectura, para no duplicar.
- Cada fila muestra su resultado. Las exitosas quedan "Guardada". Las fallidas siguen editables con el `mensaje` de `describirError`.
- **409 en un POST:** al terminar se vuelven a pedir las calificaciones. La fila toma la nota del servidor como guardada, conserva lo escrito como cambio y muestra "Este estudiante ya tenía nota (5,0). Guarda de nuevo para reemplazarla." El siguiente **Guardar** hace PATCH.
- Al terminar, siempre se vuelven a pedir las calificaciones (para tener los ids nuevos) sin borrar lo escrito en filas fallidas.
- Si hubo algún 422, se vuelven a pedir los subperiodos. Si el subperiodo pasó a CERRADO, se aplica el modo cerrado; las filas fallidas muestran su `mensaje` y sus cambios se descartan.
- Aviso final en `aria-live`: "Se guardaron 38 notas" o "Se guardaron 38 notas. 2 no se pudieron guardar." La persona se queda en la pantalla.

Reglas de salida sin guardar:

- `salidaSinGuardarGuard` (SPEC 10) cuando hay filas cambiadas o con error, con el diálogo de `shared/confirmar-salida/`.
- Con cambios, recargar o cerrar la pestaña activa `beforeunload`.
- Sin cambios pendientes no se pide confirmación.

Textos de estados:

- **Cargando:** `EstadoCarga` en el encabezado y filas de esqueleto.
- **Error:** "No pudimos cargar las calificaciones" con **Reintentar** (repite toda la carga).
- **Vacío:** "Este curso no tiene estudiantes con matrícula activa". Si hay notas sin matrícula, su sección se ve igual.
- **No encontrada:** "No encontramos esta evaluación" con **Ir a evaluaciones**.
- **Sin permiso:** `rolGuard` lleva a `/sin-permiso` (SPEC 06). Un 403 del backend muestra `EstadoError` con el mensaje de `describirError`.

## Plan de implementación

1. Agregar a `core/notas/notas.models.ts` los modelos y constantes. Anotar en `docs/pendientes-backend.md`: comprobar que la evaluación pertenezca al docente del token en `GET/POST/PATCH /calificaciones`; comprobar que `estudianteId` tenga matrícula ACTIVA en el curso de la evaluación; validar que `resultado` tenga un decimal como máximo (hoy MySQL redondea) y alinear la entidad (`precision = 5`) con la migración (`DECIMAL(2,1)`); documentar en el contrato el 409 de `POST /calificaciones`; un endpoint de calificaciones por lote.
2. Ampliar `NotasService`. Pruebas con `HttpTestingController`: cada método llama a la URL y el método del contrato; `calificaciones` envía `evaluacionId`; los bodies de POST y PATCH no llevan `personaRolId`.
3. Crear `shared/nota.ts` (`leerNota`, `formatearNota`). Pruebas: "5", "5,5", "5.5" y " 5,5 " se leen; "5,55", "abc", "0,9" y "7,1" se rechazan con su motivo; 5 → "5,0"; 5.5 → "5,5".
4. Crear `filas-calificacion.ts` y `cambios-calificacion.ts`. Pruebas: filas en orden de matrícula con su nota o vacías; notas sin matrícula aparte; "5" vs 5.0 no es cambio; vaciar una guardada es error; vacío sin nota no se envía; operaciones POST y PATCH correctas.
5. Registrar `evaluaciones/:evaluacionId/calificaciones` en `app.routes.ts` y crear la página con la carga, el acceso y el encabezado. Pruebas: el guard deja pasar solo a DOCENTE; evaluación ajena, 404 o id mal formado muestran "No encontramos esta evaluación"; la URL se corrige con `replaceUrl`; estados cargando, error con **Reintentar** y 403.
6. Agregar la columna **Calificar** / **Ver notas** a `lista-evaluaciones`. Pruebas: el enlace lleva a `/evaluaciones/{id}/calificaciones?asignacion=&subperiodo=`; el texto cambia según el estado del subperiodo; aparece en tabla y tarjetas.
7. Mostrar la lista de estudiantes con nombres en cola, avatar, progreso, vacío, notas sin matrícula y modo CERRADO. Pruebas: nunca más de 4 cadenas a la vez; campo deshabilitado hasta tener nombre; **Reintentar** de una fila solo pide esa fila; subperiodo CERRADO sin campos ni **Guardar** y con el aviso.
8. Agregar la edición: lectura, validación al salir, normalización, Escape, Enter y Shift+Enter, marca "Bajo 4,0", contador de cambios, guard de salida y `beforeunload`. Pruebas de cada regla del campo y de la confirmación al salir.
9. Agregar el guardado. Pruebas: con una fila inválida no se envía nada y el foco va a ella; POST y PATCH solo de las cambiadas; nunca más de 4 a la vez; **Guardar** deshabilitado mientras guarda; fallos parciales conservan lo escrito y el mensaje; 409 recarga y deja la fila lista para PATCH; 422 con subperiodo cerrado pasa a modo cerrado; aviso final correcto.
10. Aplicar el diseño del brief con `/impeccable` en modo Operate (el brief manda): tabla densa en escritorio, filas en móvil, objetivos de al menos 44 px, tokens `sige-*`, Fraunces en títulos y Atkinson Hyperlegible Next en el texto, foco visible, sin tarjetas anidadas, rojo de alerta para errores y notas bajo 4,0. Verificación: capturas a 375 y 1280 px (con datos y notas bajo 4,0, fallos parciales, subperiodo cerrado, vacío, error).

## Criterios de aceptación

- [X] `ng build` sin errores ni advertencias nuevas y `npm test` pasa todas las pruebas.
- [X] Probado contra el backend real: cargar notas nuevas y modificar existentes funciona y se ve al recargar.
- [X] Desde `/evaluaciones`, cada evaluación tiene **Calificar** (abierto) o **Ver notas** (cerrado), y **Volver a evaluaciones** regresa a la misma asignación y subperiodo.
- [X] DIRECTIVO, INSPECTOR, ADMINISTRATIVO, APODERADO y ESTUDIANTE llegan a `/sin-permiso` en `/evaluaciones/{id}/calificaciones`.
- [X] Una evaluación de una asignación que no es del docente, abierta por URL, muestra "No encontramos esta evaluación".
- [X] Los bodies son `{ evaluacionId, estudianteId, resultado }` (POST) y `{ resultado }` (PATCH), sin `personaRolId`.
- [X] Guardar envía solo las filas cambiadas, con POST para nuevas y PATCH para existentes, y nunca más de 4 peticiones a la vez (pestaña Red).
- [X] "5,5" y "5.5" se guardan como 5.5 y se muestran "5,5"; "5,55", "0,9" y "7,1" no se envían y muestran su mensaje.
- [X] Con una fila inválida, Guardar no envía nada y el foco va a esa fila.
- [X] Vaciar una nota guardada muestra su error y no se envía.
- [X] Con fallos parciales, las exitosas quedan "Guardada" y las fallidas siguen editables con su mensaje.
- [X] Un 409 deja la fila con la nota del servidor y lo escrito, y el siguiente Guardar la modifica.
- [X] Guardar dos veces seguidas no duplica peticiones.
- [X] Con el subperiodo CERRADO las notas se ven, no hay campos ni **Guardar**, y el aviso se lee como texto.
- [X] Las notas bajo 4,0 usan el rojo de alerta y muestran "Bajo 4,0".
- [X] Enter baja a la fila siguiente, Shift+Enter sube, Escape restaura y Enter en la última fila lleva a **Guardar**; 40 notas se cargan solo con teclado.
- [X] Un campo está deshabilitado hasta que su nombre carga; un nombre fallido muestra **Reintentar** y solo pide esa fila.
- [X] Volver a la misma evaluación no repite peticiones de nombre.
- [X] Salir con cambios sin guardar pide confirmación; sin cambios no la pide.
- [X] Con el backend apagado se ve "No pudimos cargar las calificaciones" y **Reintentar** vuelve a cargar.
- [X] A 375 px hay una fila por estudiante, sin desplazamiento horizontal, con controles de al menos 44 px.
- [X] El rojo de marca no aparece como texto; ningún estado depende solo del color.

## Decisiones

- **Sí:** URL `/evaluaciones/:evaluacionId/calificaciones?asignacion=&subperiodo=`. La evaluación es el recurso; los query params solo sirven para volver.
- **No:** solo query params como `/evaluaciones/nueva`. Tres params que validar juntos sin ganancia.
- **Sí:** mandan la asignación y el subperiodo de la evaluación; los de la URL se corrigen. Evita contradicciones.
- **Sí:** columna con **Calificar** / **Ver notas** por fila en la lista. Más explícito que un enlace en el nombre.
- **No:** fila completa clicable. Menos clara para lectores de pantalla.
- **Sí:** Enter baja, Shift+Enter sube, Escape restaura. Carga rápida tipo planilla sin envíos accidentales.
- **No:** Enter envía el formulario.
- **Sí:** guardado con botón explícito, solo filas cambiadas, límite de 4. Decisión ya tomada; no hay endpoint por lote.
- **Sí:** con alguna fila inválida no se envía nada. Los fallos parciales quedan solo para errores del servidor.
- **No:** enviar solo las válidas. Mezcla errores propios y del servidor.
- **Sí:** vaciar una nota guardada es un error de la fila. No hay endpoint para borrar.
- **No:** restaurar en silencio al vaciar.
- **Sí:** quedarse en la pantalla tras guardar, con aviso y estado por fila.
- **No:** volver a la lista al guardar bien. Corta la revisión de lo cargado.
- **Sí:** un 409 recarga las calificaciones y conserva lo escrito para un PATCH. Resuelve la carrera con otra pestaña sin perder el trabajo.
- **Sí:** notas de estudiantes sin matrícula ACTIVA en una sección aparte de solo lectura. No se pierde información.
- **Sí:** campo deshabilitado hasta tener el nombre. Evita poner la nota a otro estudiante.
- **Sí:** se encolan todos los nombres del curso (límite 4 y caché). Con campos deshabilitados, pedir solo los visibles haría que Tab y Enter se salten filas.
- **No:** nombres solo de filas visibles (patrón de SPEC 10). Rompe la carga con teclado aquí.
- **Sí:** un decimal como máximo, de 1,0 a 7,0. Es la precisión real de la columna (`DECIMAL(2,1)` en la migración V1).
- **Sí:** subperiodos desde `GET /periodos-academicos/{periodoId}/subperiodos`, como en SPEC 11. Comprueba de paso que el subperiodo es del año de la asignación.
- **No:** borradores en el navegador. Mismo criterio que SPEC 10 y 11.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El backend no comprueba que la evaluación sea del docente | La interfaz solo abre evaluaciones de asignaciones propias; queda en `docs/pendientes-backend.md`. |
| Un DIRECTIVO cierra el subperiodo durante la carga | Los 422 muestran el `mensaje`, se vuelven a pedir los subperiodos y la pantalla pasa a modo cerrado. |
| Otra pestaña guarda la misma nota (409) | Se recargan las calificaciones y la fila queda lista para PATCH sin perder lo escrito. |
| El backend redondea notas con dos decimales | La interfaz rechaza más de un decimal; queda en pendientes. |
| ~120 llamadas de nombres la primera vez en un curso de 40 | Límite de 4, orden de matrícula y caché de SPEC 07; endpoint por lote ya está en pendientes. |
| El servicio de personas falla y bloquea filas | Reintento por fila; las notas guardadas se siguen viendo. |
| Cambiar de rol con cambios sin guardar | El guard de salida pide confirmación; luego `rolGuard` aplica al nuevo rol. |

## Lo que **no** está en esta spec

- Solicitudes de excepción (SPEC 13).
- Promedios.
- Borrar calificaciones.
- Importar desde planilla.
- Modificar o eliminar evaluaciones.
- Vistas para DIRECTIVO, APODERADO y ESTUDIANTE.
- Orden o búsqueda por nombre.
- Borradores guardados.

Cada uno, si se aborda, va en su propia spec.


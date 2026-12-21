# SPEC 11 — Evaluaciones del docente

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 05, SPEC 06, SPEC 10
> **Fecha:** 2026-12-20
> **Objetivo:** Que el DOCENTE elija una asignación y un subperiodo, vea sus evaluaciones con la suma de ponderaciones y cree evaluaciones nuevas en subperiodos abiertos.

## Por qué esta spec

Es la primera pantalla del área de notas. Las specs 12 (calificaciones) y 13 (solicitudes de excepción) parten de la lista de evaluaciones que se construye aquí. Reutiliza los patrones de SPEC 09 y SPEC 10: selección en la URL, formulario en ruta propia, confirmación al salir sin guardar y aviso "guardado" de un solo uso. El backend no comprueba que la asignación pertenezca al docente del token: la interfaz solo ofrece las asignaciones propias y lo que falta queda en `docs/pendientes-backend.md`.

## Alcance

**Dentro:**

- Ampliar `AcademicoService` (`core/academico/academico.service.ts`) con `asignaturas()` y `subperiodos(periodoId)`.
- Agregar a `core/academico/academico.models.ts` los modelos `Asignatura`, `SubperiodoAcademico` y `AsignacionConNombre`.
- Crear `core/notas/notas.models.ts` y `core/notas/notas.service.ts` con `evaluaciones(filtro)` y `crearEvaluacion(datos)`. El body de crear no lleva actor.
- Crear `shared/fecha-corta.ts`: formato `dd-mm-aaaa` y fecha de hoy en `AAAA-MM-DD`, sin desfase de zona horaria.
- Funciones puras en `features/evaluaciones/`: `asignaciones-con-nombre.ts`, `subperiodo-por-defecto.ts`, `seleccion-url.ts` y `suma-ponderaciones.ts`.
- Cargador `features/evaluaciones/oferta-asignaciones.ts` (patrón de `features/anotaciones/elegir-estudiante/oferta-cursos.ts`).
- Página `/evaluaciones` (`features/evaluaciones/lista-evaluaciones/`), ruta hija del `Shell` con `rolGuard('DOCENTE')` y título "Evaluaciones · SIGE Escolar".
- Página `/evaluaciones/nueva` (`features/evaluaciones/nueva-evaluacion/`), con `rolGuard('DOCENTE')`, `salidaSinGuardarGuard` y título "Nueva evaluación · SIGE Escolar".
- Ítem "Evaluaciones" (icono `clipboard-list`) en `MENU_POR_ROL` de DOCENTE, que lleva a `/evaluaciones`.
- Estados cargando, vacío, error con **Reintentar** y sin permiso en cada paso: opciones (años, asignaciones, subperiodos), lista y formulario.
- Anotar en `docs/pendientes-backend.md` lo que falta (ver paso 1).

**Fuera de alcance (para otras specs):**

- Modificar o eliminar evaluaciones (el backend no tiene esos endpoints).
- Calificaciones por estudiante (SPEC 12). En esta spec las filas de la lista no son interactivas.
- Solicitudes de excepción de calificación (SPEC 13).
- Validar que las ponderaciones sumen 100 (el backend no lo exige; solo se muestra la suma).
- Vista de evaluaciones para DIRECTIVO, APODERADO o ESTUDIANTE.
- Consultar años escolares cerrados o asignaciones no vigentes.
- Evaluaciones en el calendario.
- Borradores guardados en el navegador.

## Modelo de datos

```ts
// core/academico/academico.models.ts — se agrega, refleja docs/api-contrato.md
export interface Asignatura { id: number; nombre: string; }
export interface SubperiodoAcademico {
  id: number;
  periodoAcademicoId: number;
  nombre: string;
  fechaInicio: string;   // AAAA-MM-DD
  fechaTermino: string;  // AAAA-MM-DD
  estado: EstadoPeriodo;
}

// Para mostrar: "Matemática · 1° Medio A"
export interface AsignacionConNombre {
  id: number;                  // asignacionDocenteId
  nombre: string;
  cursoId: number;
  periodoAcademicoId: number;
}
```

```ts
// core/notas/notas.models.ts — refleja docs/api-contrato.md
export interface Evaluacion {
  id: number;
  asignacionDocenteId: number;
  subperiodoAcademicoId: number;
  nombre: string;
  fecha: string;        // AAAA-MM-DD
  ponderacion: number;  // entero 1–100
}
export interface CrearEvaluacionRequest {
  asignacionDocenteId: number;
  subperiodoAcademicoId: number;
  nombre: string;
  fecha: string;
  ponderacion: number;
}
export interface FiltroEvaluaciones { asignacionDocenteId: number; subperiodoAcademicoId: number; }

export const MAX_NOMBRE_EVALUACION = 150;  // VARCHAR(150) NOT NULL en el backend
export const PONDERACION_MIN = 1;
export const PONDERACION_MAX = 100;
```

Endpoints (solo los del contrato):

| Acción | Endpoint | Respuesta |
| --- | --- | --- |
| Asignaciones del docente | `GET /api/academico/asignaciones-docente?docentePersonaRolId=` | `AsignacionDocente[]` |
| Años abiertos | `GET /api/academico/periodos-academicos?estado=ABIERTO` | `PeriodoAcademico[]` |
| Cursos del año | `GET /api/academico/cursos?periodoAcademicoId=` | `Curso[]` |
| Niveles | `GET /api/academico/niveles-educativos` | `NivelEducativo[]` |
| Asignaturas | `GET /api/academico/asignaturas` | `Asignatura[]` |
| Subperiodos del año | `GET /api/academico/periodos-academicos/{periodoId}/subperiodos` | `SubperiodoAcademico[]` |
| Evaluaciones | `GET /api/notas/evaluaciones?asignacionDocenteId=&subperiodoAcademicoId=` | `Evaluacion[]` |
| Crear | `POST /api/notas/evaluaciones` | `Evaluacion` |

Query params:

| Página | URL | Valores |
| --- | --- | --- |
| `/evaluaciones` | `asignacion` | id de una asignación ofrecida al docente |
| | `subperiodo` | id de un subperiodo del año de esa asignación |
| `/evaluaciones/nueva` | `asignacion`, `subperiodo` | igual que arriba; el subperiodo debe estar ABIERTO |

Reglas de selección (`/evaluaciones`):

- Se usan los periodos `ABIERTO`. Si hay uno, se usa sin preguntar. Si hay más de uno, aparece un `<select>` "Año escolar" (el más reciente primero) que filtra las asignaciones. Si no hay ninguno: vacío "No hay un año escolar abierto".
- El año no va en la URL: se deduce del curso de la asignación elegida.
- Se ofrecen solo las asignaciones `VIGENTE` (filtro en el cliente) cuyo curso pertenece a un año abierto.
- El nombre es `asignatura.nombre + " · " + nombre del curso`. El nombre del curso sale de `cursosPorRol` (`features/anotaciones/cursos-por-rol.ts`). Sin nombre de asignatura conocido se muestra solo el curso; no se inventa un nombre.
- Orden: por nombre de curso (mismo `Intl.Collator` numérico de SPEC 10) y luego por asignatura.
- La asignación se elige con un `<select>` nativo con etiqueta "Asignatura y curso".
- Sin `asignacion` en la URL se elige la primera de la lista y se escribe con `replaceUrl`. Sin asignaciones: vacío "No tienes asignaturas asignadas este año".
- El subperiodo se elige con un `<select>` nativo con etiqueta "Subperiodo". Los subperiodos se ordenan por `fechaInicio`. Los CERRADO muestran el texto "· Cerrado" en la opción ("1er semestre · Cerrado").
- Sin `subperiodo` en la URL se elige, en este orden: el que contiene la fecha de hoy; si no, el primero ABIERTO; si no, el último. Se escribe con `replaceUrl`. Sin subperiodos: vacío "Este año escolar aún no tiene subperiodos".
- Al cambiar de asignación se conserva el subperiodo si pertenece al mismo año; si no, se aplica la regla por defecto.
- Un `asignacion` o `subperiodo` inválido en la URL (mal formado, no ofrecido, de otro año) se descarta y la URL se corrige con `replaceUrl`.
- Las fechas se comparan como texto `AAAA-MM-DD`. Nunca se usa `new Date('AAAA-MM-DD')`, que interpreta la fecha en UTC.

Reglas de la lista (`/evaluaciones`):

- Encabezado: título "Evaluaciones", los selectores y el botón **Nueva evaluación** (lleva a `/evaluaciones/nueva?asignacion=&subperiodo=`). El botón solo aparece con un subperiodo ABIERTO.
- Bajo los selectores se muestra el rango del subperiodo: "Del 03-03-2026 al 10-07-2026".
- **Subperiodo CERRADO:** aviso con icono `lock` y el texto "Este subperiodo está cerrado. Puedes revisar sus evaluaciones, pero no crear nuevas." No depende solo del color. La lista se ve igual.
- Escritorio: tabla con `<caption>` ("Evaluaciones de Matemática · 1° Medio A, 1er semestre") y columnas Nombre, Fecha (`dd-mm-aaaa`) y Ponderación ("30 %").
- Móvil: una tarjeta por evaluación con nombre, fecha y ponderación, en una sola columna.
- Se respeta el orden del backend (fecha ascendente). No se reordena en el cliente.
- Pie de la lista: "Suma de ponderaciones: 80 %" y una línea de texto neutro:
  - suma menor que 100: "Faltan 20 % para llegar a 100 %".
  - suma igual a 100: "Las ponderaciones suman 100 %".
  - suma mayor que 100: "Supera el 100 % por 10".
- La suma usa el color de texto normal. No se usa rojo: no es un error.
- Las filas y tarjetas no son interactivas en esta spec.
- Al volver de guardar, muestra "Evaluación guardada" en una región `aria-live` una sola vez (state del router, mismo patrón que `AVISO_ANOTACION_GUARDADA` de SPEC 10). Recargar la página no lo repite.

Reglas del formulario (`/evaluaciones/nueva`):

- Una columna en todos los tamaños.
- Asignación y subperiodo llegan por la URL y se muestran como texto: "Matemática · 1° Medio A", "1er semestre, del 03-03-2026 al 10-07-2026". Un botón **Cambiar** vuelve a `/evaluaciones` con la misma selección.
- Si `asignacion` o `subperiodo` no son válidos, o el subperiodo está CERRADO, se navega a `/evaluaciones` con `replaceUrl` (conservando lo que sea válido).
- **Nombre:** `input` de texto, obligatorio (se recorta el espacio al inicio y al final), máximo 150 caracteres. Contador visible "40 de 150 caracteres" asociado con `aria-describedby`; se anuncia con `aria-live="polite"` solo al quedar 20 o menos. El campo no corta el texto: pasar el límite muestra el error.
- **Fecha:** `input type="date"` obligatorio, con `min` y `max` del subperiodo y sin valor por defecto. Texto de ayuda "Entre 03-03-2026 y 10-07-2026". Se valida también en código (el `min`/`max` del navegador no basta).
- **Ponderación:** `input` con `inputmode="numeric"`, obligatorio, entero de 1 a 100, con el sufijo "%" visible fuera del campo.
- Aviso no bloqueante bajo la ponderación, con `aria-live="polite"`: si la suma actual más la nueva ponderación supera 100, "Con esta evaluación, la suma del subperiodo queda en 110 %." Texto neutro; se puede guardar igual. La suma actual sale de `GET /api/notas/evaluaciones` con la misma asignación y subperiodo.
- No se guarda solo. Botones **Guardar** y **Cancelar** (vuelve a la lista). Mientras guarda, **Guardar** queda deshabilitado con el texto "Guardando…", para no duplicar.
- Al enviar con errores: cada campo muestra su mensaje debajo y el foco va al primer campo inválido. Mensajes:
  - "Escribe un nombre"
  - "El nombre no puede superar los 150 caracteres"
  - "Elige una fecha"
  - "La fecha debe estar entre 03-03-2026 y 10-07-2026"
  - "Escribe la ponderación"
  - "La ponderación debe ser un número entero entre 1 y 100"
- Al guardar bien: navega a `/evaluaciones?asignacion=&subperiodo=` con "Evaluación guardada". La nueva aparece en su lugar por fecha.
- Errores del backend (422, 403, 404, otros) se muestran con `describirError` (SPEC 06) sobre los botones, en un bloque con `role="alert"`, **sin borrar lo escrito**. Un 422 por subperiodo recién cerrado muestra el `mensaje` del backend.

Reglas de salida sin guardar:

- `/evaluaciones/nueva` usa `salidaSinGuardarGuard` (SPEC 10) cuando hay cambios, con el mismo diálogo de `shared/confirmar-salida/`.
- Con cambios sin guardar, recargar o cerrar la pestaña activa el aviso nativo (`beforeunload`).
- Después de guardar bien no se pide confirmación.

Textos de estados:

- **Opciones cargando:** `EstadoCarga` en la zona de selectores. **Error:** "No pudimos cargar tus asignaturas" con **Reintentar**.
- **Subperiodos con error:** "No pudimos cargar los subperiodos" con **Reintentar**.
- **Vacíos de selección:** "No hay un año escolar abierto", "No tienes asignaturas asignadas este año", "Este año escolar aún no tiene subperiodos".
- **Evaluaciones cargando:** filas de esqueleto. **Vacío:** "Aún no hay evaluaciones en este subperiodo" con **Nueva evaluación** si el subperiodo está ABIERTO; si está CERRADO, solo el texto. **Error:** "No pudimos cargar las evaluaciones" con **Reintentar**.
- **Formulario cargando:** `EstadoCarga` mientras se valida la URL y se pide la suma. **Error:** "No pudimos preparar el formulario" con **Reintentar**.
- **Sin permiso:** `rolGuard` lleva a `/sin-permiso` (SPEC 06). Un 403 del backend en cualquier paso muestra `EstadoError` con el mensaje de `describirError`.

## Plan de implementación

1. Agregar `Asignatura`, `SubperiodoAcademico` y `AsignacionConNombre` a `core/academico/academico.models.ts`. Crear `core/notas/notas.models.ts`. Anotar en `docs/pendientes-backend.md`: comprobar que `asignacionDocenteId` pertenezca al docente del token y esté VIGENTE al crear y al listar evaluaciones; documentar en el contrato que `nombre` de `CrearEvaluacionRequest` tiene máximo 150 caracteres y validar el largo antes de insertar (hoy no se valida); comprobar que el subperiodo pertenezca al año del curso de la asignación.
2. Ampliar `AcademicoService` con `asignaturas()` y `subperiodos(periodoId)`. Pruebas con `HttpTestingController`: cada método llama a la URL y el método correctos.
3. Crear `core/notas/notas.service.ts`. Pruebas: `evaluaciones` envía ambos params; `crearEvaluacion` hace POST al endpoint del contrato, envía el nombre recortado y el body no lleva ningún `personaRolId`.
4. Crear `shared/fecha-corta.ts` (`formatearFecha`, `hoyIso`). Pruebas: `2026-03-03` → `03-03-2026`; `hoyIso` usa la fecha local, no UTC.
5. Crear las funciones puras `asignaciones-con-nombre.ts`, `subperiodo-por-defecto.ts`, `seleccion-url.ts` y `suma-ponderaciones.ts`. Pruebas: solo VIGENTE y de años abiertos; nombre "Matemática · 1° Medio A" y sin asignatura solo el curso; orden por curso y asignatura; subperiodo de hoy, luego primero ABIERTO, luego el último; params mal formados se marcan para corregir; textos de la suma (menor, igual, mayor que 100).
6. Crear `oferta-asignaciones.ts`, registrar `evaluaciones` en `app.routes.ts`, agregar el ítem de DOCENTE en `menu-por-rol.ts` y crear `features/evaluaciones/lista-evaluaciones/` con selectores, URL y estados de opciones. Pruebas: el guard deja pasar solo a DOCENTE; el menú de DOCENTE tiene el ítem; varios años muestran "Año escolar"; sin `asignacion` se elige la primera con `replaceUrl`; params inválidos se corrigen; estados cargando, vacíos y error con **Reintentar**.
7. Agregar a la lista las evaluaciones, la suma, el aviso de subperiodo cerrado y el aviso "Evaluación guardada". Pruebas: tabla con fecha `dd-mm-aaaa` y "30 %"; textos de la suma; subperiodo CERRADO sin **Nueva evaluación** y con el aviso; estados cargando, vacío y error; el aviso aparece una vez.
8. Registrar `evaluaciones/nueva` y crear `features/evaluaciones/nueva-evaluacion/` con el formulario reactivo tipado. Pruebas: params inválidos o subperiodo CERRADO vuelven a la lista; nombre obligatorio y máximo 150 con contador; fecha fuera de rango rechazada; ponderación 0, 101 y 2,5 rechazadas; aviso de suma sobre 100 sin bloquear; errores al enviar y foco al primer inválido; **Guardar** deshabilitado mientras guarda; éxito navega a la lista con "Evaluación guardada"; un 422 muestra el `mensaje` y conserva lo escrito; salir con cambios pide confirmación.
9. Aplicar el diseño del brief con `/impeccable` en modo Operate (el brief manda): tabla en escritorio y tarjetas en móvil, una columna en el formulario, objetivos de al menos 44 px, tokens `sige-*`, Fraunces en títulos y Atkinson Hyperlegible Next en el texto, foco visible, sin tarjetas anidadas, rojo de alerta solo para errores. Verificación: capturas a 375 y 1280 px de la lista (con datos, vacía, subperiodo cerrado, error) y del formulario con errores.

## Criterios de aceptación

- [X] `ng build` sin errores ni advertencias nuevas y `npm test` pasa todas las pruebas.
- [X] Probado contra el backend real: crear una evaluación funciona y aparece en la lista en su lugar por fecha.
- [X] El body de crear contiene solo `asignacionDocenteId`, `subperiodoAcademicoId`, `nombre`, `fecha` y `ponderacion`.
- [X] DOCENTE ve el ítem "Evaluaciones" y llega a `/evaluaciones`; DIRECTIVO, INSPECTOR, ADMINISTRATIVO, APODERADO y ESTUDIANTE llegan a `/sin-permiso` en `/evaluaciones` y `/evaluaciones/nueva`.
- [X] El selector solo ofrece asignaciones VIGENTE del docente en años abiertos, con nombres "Asignatura · Curso" y sin ids visibles.
- [X] Al entrar sin params se eligen la primera asignación y el subperiodo que contiene hoy (o el primero abierto, o el último), y la URL los refleja.
- [X] Recargar `/evaluaciones?asignacion=&subperiodo=` muestra la misma selección.
- [X] La suma de ponderaciones y su texto son correctos para sumas bajo, igual y sobre 100, sin color rojo.
- [X] Con un subperiodo CERRADO la lista se ve, no aparece **Nueva evaluación** y el aviso de cerrado se lee como texto.
- [X] Abrir `/evaluaciones/nueva` con un subperiodo CERRADO o params inválidos lleva a `/evaluaciones`.
- [X] Un nombre vacío o de más de 150 caracteres, una fecha fuera del rango del subperiodo y una ponderación 0, 101 o decimal no se envían y muestran su mensaje.
- [X] El aviso de suma sobre 100 aparece en el formulario y no impide guardar.
- [X] Guardar dos veces seguidas crea una sola evaluación.
- [X] Al guardar, se vuelve a la lista con "Evaluación guardada", y recargar no repite el aviso.
- [X] Un error 422 del backend se ve con su `mensaje` y lo escrito sigue en los campos.
- [X] Salir de `/evaluaciones/nueva` con cambios pide confirmación; sin cambios no la pide.
- [X] Con el backend apagado, opciones, subperiodos y lista muestran su error y **Reintentar** vuelve a cargar.
- [X] Todo el flujo se completa solo con teclado, con foco visible.
- [X] A 375 px la lista son tarjetas y el formulario es de una columna, sin desplazamiento horizontal, con controles de al menos 44 px.
- [X] El rojo de marca no aparece como texto; ningún estado depende solo del color.

## Decisiones

- **Sí:** un solo `<select>` "Asignatura y curso". Un docente tiene pocas asignaciones y queda un solo param en la URL.
- **No:** selects encadenados de curso y asignatura, o una lista de botones. Más pasos o más espacio sin ganancia.
- **Sí:** solo años ABIERTO, con todos sus subperiodos (abiertos y cerrados). Selector "Año escolar" solo si hay más de uno, igual que SPEC 10.
- **No:** años cerrados. Las asignaciones se filtran por VIGENTE, así que casi no habría nada que mostrar.
- **Sí:** subperiodo por defecto: el de hoy, luego el primero abierto, luego el último. Evita un paso en cada visita.
- **Sí:** primera asignación elegida por defecto y escrita con `replaceUrl`. El docente ve evaluaciones de inmediato.
- **Sí:** el año se deduce de la asignación y no va en la URL. Menos params que puedan contradecirse.
- **Sí:** suma con texto neutro y aviso no bloqueante en el formulario. Informa sin exigir lo que el backend no exige.
- **No:** bloquear al pasar de 100. Contradice el fuera de alcance y queda como pendiente opcional del backend.
- **Sí:** asignación y subperiodo fijos en el formulario, llegados desde la lista. Evita duplicar la selección y mantiene estable el aviso de suma.
- **Sí:** nombre de máximo 150 caracteres. Es el largo real de la columna (`VARCHAR(150) NOT NULL`, verificado en `Evaluacion.java` y la migración V1); el contrato no lo documenta y queda en pendientes.
- **Sí:** `GET /api/notas/evaluaciones` con ambos params. La lista es de una asignación en un subperiodo.
- **Sí:** subperiodos desde `GET /periodos-academicos/{periodoId}/subperiodos`. **No:** `GET /subperiodos-academicos/{id}`: el formulario ya tiene el año por la asignación.
- **Sí:** las filas no son interactivas. La entrada a calificaciones llega con SPEC 12.
- **Sí:** fechas comparadas como texto `AAAA-MM-DD`. Evita el desfase de un día por UTC.
- **No:** borradores en el navegador. Mismo criterio que SPEC 10.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El backend no comprueba que la asignación sea del docente del token | La interfaz solo ofrece las asignaciones propias VIGENTE y descarta las ajenas en la URL; queda en `docs/pendientes-backend.md`. |
| Un DIRECTIVO cierra el subperiodo con el formulario abierto | El 422 muestra el `mensaje` del backend y conserva lo escrito. |
| Desfase de un día al interpretar fechas en UTC | Comparación y formato como texto `AAAA-MM-DD`, con pruebas en el paso 4. |
| El backend no valida el largo del nombre y responde 500 | La interfaz limita a 150 antes de enviar; queda en pendientes. |
| Una asignación finalizada con evaluaciones deja de verse | Aceptado: solo se ofrecen asignaciones VIGENTE. Consultar años anteriores queda fuera de alcance. |
| Cambiar de rol con el formulario abierto | El guard de salida pide confirmación; luego `rolGuard` aplica al nuevo rol. |

## Lo que **no** está en esta spec

- Modificar o eliminar evaluaciones.
- Calificaciones (SPEC 12) y solicitudes de excepción (SPEC 13).
- Validar que las ponderaciones sumen 100.
- Vistas para DIRECTIVO, APODERADO y ESTUDIANTE.
- Años cerrados y asignaciones no vigentes.
- Evaluaciones en el calendario.
- Borradores guardados.

Cada uno, si se aborda, va en su propia spec.

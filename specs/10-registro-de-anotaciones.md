# SPEC 10 — Registro de anotaciones

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 05, SPEC 06, SPEC 07, SPEC 09
> **Fecha:** 2026-12-18
> **Objetivo:** Que DOCENTE e INSPECTOR elijan un estudiante por curso, vean su historial de anotaciones y puedan crear, modificar la descripción y anular anotaciones según su rol y autoría.

## Por qué esta spec

Es la primera spec que escribe datos de convivencia y la primera que elige un estudiante sin partir desde una anotación. Introduce tres patrones reutilizables: el selector curso → estudiante con nombres bajo demanda y límite de concurrencia, la confirmación al salir con cambios sin guardar, y el diálogo de confirmación con motivo. El backend no comprueba autoría ni que el actor coincida con el token: la interfaz aplica las reglas de permisos y lo que falta queda en `docs/pendientes-backend.md`.

## Alcance

**Dentro:**

- Ampliar `AnotacionesService` (`core/anotaciones/anotaciones.service.ts`) con `crear(datos)`, `modificar(id, descripcion)`, `anular(id, motivo)` y `porEstudiante(estudianteId)`. El actor sale siempre de `AuthService.personaRolActivo()`, nunca del formulario.
- `AcademicoService` (`core/academico/academico.service.ts`): `periodos(estado)`, `cursos(periodoAcademicoId)`, `nivelesEducativos()`, `matriculas(cursoId, estado)` y `asignacionesDocente(docentePersonaRolId)`.
- Limitador de concurrencia reutilizable (`shared/limitar-concurrencia.ts`): como máximo 4 cadenas de nombre a la vez.
- Componente `features/anotaciones/elegir-estudiante/`: selector de curso y lista de estudiantes del curso, con nombres que se piden al entrar en pantalla.
- Página `/anotaciones/estudiantes` (historial por estudiante), ruta hija del `Shell` con `rolGuard('DOCENTE', 'INSPECTOR')` y título "Historial de anotaciones · SIGE Escolar".
- Página `/anotaciones/nueva` (formulario de creación), con `rolGuard('DOCENTE', 'INSPECTOR')`, guard de salida sin guardar y título "Nueva anotación · SIGE Escolar".
- Ítem "Anotaciones" (icono `sige-anotacion`) en `MENU_POR_ROL` de DOCENTE, que lleva a `/anotaciones/estudiantes`.
- Botón "Registrar anotación" en la bandeja (`/anotaciones`) visible solo para INSPECTOR, que lleva a `/anotaciones/estudiantes`.
- Panel de detalle de SPEC 09 con acciones **Modificar descripción** y **Anular**, según rol y autoría, tanto en el historial como en la bandeja. DIRECTIVO sigue en solo lectura.
- Diálogo de anulación (CDK Dialog) con motivo obligatorio y contador.
- Diálogo reutilizable de cambios sin guardar (`shared/confirmar-salida/`) y guard funcional `salidaSinGuardarGuard`.
- Estados cargando, vacío, error con **Reintentar** y sin permiso en cada paso: cursos, estudiantes, historial, formulario y panel.
- Anotar en `docs/pendientes-backend.md` lo que falta (ver paso 1).

**Fuera de alcance (para otras specs):**

- Notificaciones generadas por la anotación (backend pendiente B13).
- Editar categoría o gravedad (el backend solo permite cambiar la descripción).
- Acciones masivas (anotar a varios estudiantes a la vez).
- Adjuntos.
- Buscar estudiantes por nombre o RUT, y ordenar la lista por nombre (no hay endpoint).
- Historial de auditoría de una anotación.
- Borradores guardados en el navegador.
- Vistas de anotaciones para APODERADO y ESTUDIANTE.
- Historial por estudiante para DIRECTIVO (sigue usando el filtro de la bandeja).

## Modelo de datos

```ts
// core/anotaciones/anotaciones.models.ts — se agregan los bodies del contrato
export interface CrearAnotacionRequest {
  estudianteId: number;
  autorPersonaRolId: number;
  categoria: CategoriaAnotacion;
  gravedad: GravedadAnotacion | null;   // null si la categoría no es NEGATIVA
  descripcion: string;
}
export interface ModificarAnotacionRequest { modificadorPersonaRolId: number; descripcion: string; }
export interface AnularAnotacionRequest { anuladorPersonaRolId: number; motivo: string; }

export const MAX_DESCRIPCION = 1000;
export const MAX_MOTIVO_ANULACION = 500;
```

```ts
// core/academico/academico.models.ts — refleja docs/api-contrato.md
export type EstadoPeriodo = 'ABIERTO' | 'CERRADO';
export type EstadoMatricula = 'ACTIVA' | 'RETIRADA' | 'FINALIZADA';
export type EstadoVigencia = 'VIGENTE' | 'NO_VIGENTE';

export interface PeriodoAcademico { id: number; nombreAnio: string; fechaInicio: string; fechaTermino: string; estado: EstadoPeriodo; }
export interface Curso { id: number; nivelEducativoId: number; periodoAcademicoId: number; paralelo: string; profesorJefePersonaRolId: number; }
export interface NivelEducativo { id: number; nombre: string; }
export interface Matricula { id: number; estudianteId: number; cursoId: number; estado: EstadoMatricula; motivo: string | null; fechaInicioVigencia: string; fechaTerminoVigencia: string | null; }
export interface AsignacionDocente { id: number; docentePersonaRolId: number; asignaturaId: number; cursoId: number; fechaInicioVigencia: string; fechaTerminoVigencia: string | null; estado: EstadoVigencia; }

// Para mostrar: "1° Medio A" = `${nivel.nombre} ${curso.paralelo}`
export interface CursoConNombre { id: number; nombre: string; periodoAcademicoId: number; }
```

Endpoints (solo los del contrato):

| Acción | Endpoint | Respuesta |
| --- | --- | --- |
| Crear | `POST /api/anotaciones/anotaciones` | `Anotacion` |
| Modificar | `PATCH /api/anotaciones/anotaciones/{id}` | 204 |
| Anular | `PATCH /api/anotaciones/anotaciones/{id}/anular` | 204 |
| Historial | `GET /api/anotaciones/anotaciones/estudiante/{estudianteId}` | `Anotacion[]` |
| Detalle | `GET /api/anotaciones/anotaciones/{id}` (ya existe en SPEC 09) | `Anotacion` |
| Periodos abiertos | `GET /api/academico/periodos-academicos?estado=ABIERTO` | `PeriodoAcademico[]` |
| Cursos | `GET /api/academico/cursos?periodoAcademicoId=` | `Curso[]` |
| Niveles | `GET /api/academico/niveles-educativos` | `NivelEducativo[]` |
| Estudiantes del curso | `GET /api/academico/matriculas?cursoId=&estado=ACTIVA` | `Matricula[]` |
| Cursos del docente | `GET /api/academico/asignaciones-docente?docentePersonaRolId=` | `AsignacionDocente[]` |
| Nombre de estudiante | Cadena de SPEC 07 (`PersonasService.porEstudianteId`) | `NombrePersona` |

Query params:

| Página | URL | Valores |
| --- | --- | --- |
| `/anotaciones/estudiantes` | `curso` | id de un curso ofrecido al rol activo |
| | `estudiante` | `estudianteId` con matrícula ACTIVA en ese curso |
| | `anotacion` | id de anotación: abre el panel |
| `/anotaciones/nueva` | `curso`, `estudiante` | igual que arriba; llegan desde el historial |

Reglas de cursos y estudiantes:

- Se usan los periodos `ABIERTO`. Si hay uno, se usa sin preguntar. Si hay más de uno, aparece un selector "Año escolar" antes del curso. Si no hay ninguno: vacío "No hay un año escolar abierto".
- **INSPECTOR:** todos los cursos del periodo.
- **DOCENTE:** solo los cursos con una asignación `VIGENTE` (filtro en el cliente; el endpoint no filtra por estado), sin repetir cursos con varias asignaturas, e intersectados con los cursos del periodo. Sin cursos: vacío "No tienes cursos asignados este año".
- El nombre del curso es `nivel.nombre + " " + paralelo`. Los cursos se ordenan por nombre de nivel y luego paralelo.
- El curso se elige con un `<select>` nativo con etiqueta "Curso".
- Los estudiantes se muestran **en el orden de las matrículas**, sin reordenar por nombre.
- Cada fila pide su nombre **solo al entrar en pantalla** (`IntersectionObserver`), a través del limitador (máximo 4 cadenas a la vez) y de la caché de SPEC 07. Mientras tanto muestra el esqueleto de `PersonaNombre`.
- Al cambiar de curso se cancelan las peticiones de nombre pendientes del curso anterior.
- Cada estudiante es un botón (o `role="radio"` dentro de un grupo con nombre "Estudiantes de 1° Medio A") con avatar y nombre. El elegido queda marcado con texto y borde, no solo con color.
- Un `curso` o `estudiante` inválido en la URL (no ofrecido al rol, sin matrícula ACTIVA) se descarta y la URL se corrige con `replaceUrl`.

Reglas de permisos (decididas en la interfaz; el backend no las comprueba):

- **Modificar y anular:** DOCENTE solo si `autorPersonaRolId === personaRolActivo`. INSPECTOR cualquier anotación. DIRECTIVO nunca.
- Una anotación ANULADA no muestra **Modificar descripción** ni **Anular**.
- Sin permiso, los botones no aparecen (no se muestran deshabilitados).

Reglas del historial (`/anotaciones/estudiantes`):

- En escritorio, dos columnas: a la izquierda curso y estudiantes; a la derecha el historial del estudiante elegido. En móvil, una columna: primero curso y lista; al elegir un estudiante se ve su historial con el botón "Cambiar estudiante" (quita `estudiante` de la URL).
- Encabezado del historial: `PersonaNombre` del estudiante, curso y botón **Nueva anotación** (lleva a `/anotaciones/nueva?curso=&estudiante=`).
- Se muestran todas las anotaciones (vigentes y anuladas), ordenadas por `fechaCreacion` descendente en el cliente (es una lista sin paginar). Cada ítem muestra fecha, categoría, gravedad, estado, autor y el inicio de la descripción. Las etiquetas y el formato son los de SPEC 09 (`anotaciones.formato.ts`, `etiquetas-anotacion.ts`).
- Activar un ítem abre el panel de detalle (`anotacion=<id>` en la URL), con las mismas reglas de foco, Escape y **Atrás** de SPEC 09.
- Después de modificar o anular, se vuelve a pedir el historial.

Reglas del formulario (`/anotaciones/nueva`):

- Una columna en todos los tamaños. Campos en orden: estudiante, categoría, gravedad, descripción.
- **Estudiante:** si llega por URL, se muestra elegido (`PersonaNombre` y curso) con el botón "Cambiar". Si no, se usa `elegir-estudiante`.
- **Categoría:** grupo de radios Positiva / Negativa / Académica, obligatorio, sin valor por defecto.
- **Gravedad:** grupo de radios Leve / Grave / Gravísima. Solo aparece cuando la categoría es NEGATIVA y entonces es obligatoria. Al cambiar a otra categoría se limpia y se envía `null`.
- **Descripción:** `textarea`, obligatoria (se recorta el espacio al inicio y al final), máximo 1000 caracteres. Contador visible "320 de 1000 caracteres" asociado con `aria-describedby`; se anuncia con `aria-live="polite"` solo al quedar 100 o menos. El `textarea` no corta el texto: pasar el límite muestra el error.
- No se guarda solo. Botones **Guardar** y **Cancelar** (vuelve al historial). Mientras guarda, **Guardar** queda deshabilitado con el texto "Guardando…", para no duplicar.
- Al enviar con errores: cada campo muestra su mensaje debajo y el foco va al primer campo inválido. Mensajes: "Elige un estudiante", "Elige una categoría", "Elige la gravedad", "Escribe una descripción", "La descripción no puede superar los 1000 caracteres".
- Al guardar bien: navega a `/anotaciones/estudiantes?curso=&estudiante=` y muestra "Anotación guardada" en una región `aria-live`. La nueva queda primera en el historial.
- Errores del backend (422, 403, 404, otros) se muestran con `describirError` (SPEC 06) sobre los botones, en un bloque con `role="alert"`, **sin borrar lo escrito**.

Reglas del panel (modificar y anular):

- **Modificar descripción:** cambia la descripción del panel por un `textarea` con el texto actual, el mismo contador y validación del formulario, y botones **Guardar cambios** y **Cancelar**. **Guardar cambios** se deshabilita si el texto no cambió.
- **Anular:** abre un diálogo (CDK Dialog, con foco atrapado) con el título "Anular anotación", el texto "La anotación quedará como anulada y seguirá visible en el historial. Esta acción no se puede deshacer.", el campo "Motivo de la anulación" (obligatorio, máximo 500, con contador) y los botones **Anular anotación** y **Cancelar**. El foco inicial va al campo motivo; Escape cierra sin anular.
- Al terminar bien, el panel vuelve a pedir la anotación y muestra "Descripción actualizada" o "Anotación anulada" (`aria-live`). Quien usa el panel (historial o bandeja) recarga su lista.
- Un 422 (por ejemplo, la anotación ya fue anulada por otra persona) muestra el `mensaje` en el panel o el diálogo, conserva lo escrito y vuelve a pedir la anotación para reflejar su estado real. Un 404 muestra "No encontramos esta anotación". Un 403 muestra el mensaje de `describirError`.
- El rojo de marca nunca es texto. El botón **Anular anotación** usa el estilo de acción destructiva del brief, con texto explícito, sin depender solo del color.

Reglas de salida sin guardar:

- `/anotaciones/nueva` usa `salidaSinGuardarGuard` (`canDeactivate`) cuando hay cambios: diálogo "Tienes cambios sin guardar. ¿Quieres salir igual?" con **Seguir editando** (foco inicial) y **Salir sin guardar**.
- El panel en modo edición pide la misma confirmación al cerrarse (Cerrar, Escape, clic fuera, **Atrás**).
- Con cambios sin guardar, recargar o cerrar la pestaña activa el aviso nativo (`beforeunload`).
- Después de guardar bien no se pide confirmación.

Textos de estados:

- **Cursos cargando:** `EstadoCarga` en el selector. **Error:** "No pudimos cargar los cursos" con **Reintentar**.
- **Estudiantes cargando:** filas de esqueleto. **Vacío:** "Este curso no tiene estudiantes con matrícula activa". **Error:** "No pudimos cargar los estudiantes" con **Reintentar**.
- **Sin estudiante elegido (escritorio):** "Elige un estudiante para ver su historial".
- **Historial cargando:** filas de esqueleto. **Vacío:** "Este estudiante no tiene anotaciones" / "Cuando registres una, aparecerá aquí." con **Nueva anotación**. **Error:** "No pudimos cargar el historial" con **Reintentar**.
- **Sin permiso:** `rolGuard` lleva a `/sin-permiso` (SPEC 06). Un 403 del backend en cualquier paso muestra `EstadoError` con el mensaje de `describirError`.

## Plan de implementación

1. Agregar a `core/anotaciones/anotaciones.models.ts` los bodies y límites. Crear `core/academico/academico.models.ts`. Anotar en `docs/pendientes-backend.md`: comprobación de autoría al modificar y anular (y que el actor coincida con el token); nombres de estudiantes en la respuesta de matrículas o un endpoint de nombres por lote, para ordenar por nombre; aclarar en el contrato que `gravedad` es nula fuera de NEGATIVA en `CrearAnotacionRequest`.
2. Ampliar `AnotacionesService` con `crear`, `modificar`, `anular` y `porEstudiante`. Pruebas con `HttpTestingController`: cada método llama a la URL y el método correctos; el actor del body es el `personaRolActivo` de la sesión; `gravedad` va `null` si la categoría no es NEGATIVA; la descripción y el motivo se envían recortados.
3. Crear `core/academico/academico.service.ts`. Pruebas: cada método arma la URL y los params del contrato; `matriculas` envía `estado=ACTIVA`.
4. Crear `shared/limitar-concurrencia.ts`. Pruebas: con 10 pedidos y límite 4 nunca hay más de 4 activos; al terminar uno empieza el siguiente; cancelar un pedido en cola no lo ejecuta; un error libera el cupo.
5. Crear `features/anotaciones/cursos-por-rol.ts` (función pura: cursos, niveles, asignaciones, rol → `CursoConNombre[]` ordenados). Pruebas: INSPECTOR ve todos; DOCENTE solo los de asignaciones VIGENTE, sin repetidos y del periodo; nombre "1° Medio A"; orden por nivel y paralelo.
6. Crear `features/anotaciones/elegir-estudiante/` (periodo, curso, lista con nombres bajo demanda). Pruebas: estados de cursos y estudiantes (cargando, vacío, error, **Reintentar**); varios periodos muestran "Año escolar"; solo las filas visibles piden nombre; cambiar de curso cancela los pendientes; elegir emite el `estudianteId`; navegable con teclado.
7. Registrar `anotaciones/estudiantes` en `app.routes.ts`, agregar el ítem de DOCENTE en `menu-por-rol.ts` y crear `features/anotaciones/historial-estudiante/` con el selector, la URL (`curso`, `estudiante`, `anotacion`) y la lista de anotaciones. Pruebas: el guard deja pasar solo a DOCENTE e INSPECTOR; el menú de DOCENTE tiene el ítem; params inválidos se corrigen con `replaceUrl`; historial ordenado por fecha descendente con anuladas visibles; estados cargando, vacío y error; el panel se abre desde un ítem y desde la URL.
8. Crear `shared/confirmar-salida/` y `core/navegacion/salida-sin-guardar.guard.ts`. Pruebas: sin cambios sale directo; con cambios muestra el diálogo; **Seguir editando** cancela la navegación; **Salir sin guardar** la permite; `beforeunload` solo con cambios.
9. Registrar `anotaciones/nueva` y crear `features/anotaciones/nueva-anotacion/` con el formulario reactivo tipado. Pruebas: gravedad aparece y es obligatoria solo con NEGATIVA y se limpia al cambiar; contador y límite de 1000; errores al enviar y foco al primer inválido; **Guardar** deshabilitado mientras guarda; éxito navega al historial con "Anotación guardada"; un 422 muestra el `mensaje` y conserva lo escrito; el estudiante llega preelegido por URL.
10. Agregar al panel de detalle (`features/anotaciones/detalle-anotacion/`) la función de permisos (`features/anotaciones/permisos-anotacion.ts`) y el modo **Modificar descripción**, con la salida `actualizada`. Pruebas de permisos: DOCENTE autor sí, DOCENTE no autor no, INSPECTOR sí, DIRECTIVO no, ANULADA no. Pruebas del panel: guardar envía el PATCH y emite `actualizada`; sin cambios no se puede guardar; 422 conserva el texto y vuelve a pedir; cerrar con cambios pide confirmación.
11. Crear `features/anotaciones/anular-anotacion/` (diálogo) y conectarlo al panel. Pruebas: motivo obligatorio y máximo 500; foco inicial en el motivo; Escape cierra sin petición; éxito envía el PATCH, muestra "Anotación anulada" y emite `actualizada`; 422 muestra el `mensaje` y conserva el motivo.
12. Conectar la bandeja: botón "Registrar anotación" solo para INSPECTOR y recarga de la página actual al recibir `actualizada`. Pruebas: DIRECTIVO no ve el botón ni las acciones del panel; INSPECTOR ve ambos; tras anular, la bandeja vuelve a pedir la misma página.
13. Aplicar el diseño del brief con `/impeccable` en modo Operate (el brief manda): una columna en móvil, objetivos de al menos 44 px, tokens `sige-*`, Fraunces en títulos y Atkinson Hyperlegible Next en el texto, foco visible, sin tarjetas anidadas, rojo de alerta para errores y acción destructiva sin depender solo del color. Verificación: capturas a 375 y 1280 px del historial (con datos, vacío, error), del formulario con errores y del diálogo de anulación.

## Criterios de aceptación

- [X] `ng build` sin errores ni advertencias nuevas y `npm test` pasa todas las pruebas.
- [X] Probado contra el backend real: crear, modificar y anular funcionan y se reflejan en el historial y en la bandeja.
- [X] El body de crear, modificar y anular lleva el `personaRolId` del rol activo, y ningún formulario lo pide.
- [X] DOCENTE ve el ítem "Anotaciones" y llega a `/anotaciones/estudiantes`; DIRECTIVO, ADMINISTRATIVO, APODERADO y ESTUDIANTE llegan a `/sin-permiso` en `/anotaciones/estudiantes` y `/anotaciones/nueva`.
- [X] Un DOCENTE solo ve los cursos donde tiene una asignación vigente; un INSPECTOR ve todos los del periodo abierto.
- [X] Al abrir un curso de 40 estudiantes, solo se piden los nombres de las filas visibles y nunca hay más de 4 cadenas de nombre en curso a la vez (pestaña Red).
- [X] Volver a un curso ya visto no repite peticiones de nombre (caché de SPEC 07).
- [X] La gravedad solo aparece con Negativa, es obligatoria ahí, y con otra categoría se envía `null`.
- [X] Una descripción vacía o de más de 1000 caracteres no se envía y muestra su mensaje; el contador es correcto.
- [X] Guardar dos veces seguidas crea una sola anotación.
- [X] Al guardar, se vuelve al historial con "Anotación guardada" y la nueva aparece primera.
- [X] Un error 422 del backend se ve con su `mensaje` y el texto escrito sigue en el campo.
- [X] Un DOCENTE no ve **Modificar descripción** ni **Anular** en anotaciones de otro autor; un INSPECTOR sí; un DIRECTIVO nunca.
- [X] Una anotación ANULADA no muestra acciones y sigue visible en el historial con la etiqueta "Anulada" y su motivo.
- [X] Anular sin motivo no es posible; con motivo, la anotación pasa a ANULADA tras confirmar en el diálogo.
- [X] Salir de `/anotaciones/nueva` o cerrar el panel en edición con cambios pide confirmación; sin cambios no la pide.
- [X] Recargar `/anotaciones/estudiantes?curso=&estudiante=&anotacion=` muestra el mismo curso, estudiante y panel.
- [X] Con el backend apagado, cada paso (cursos, estudiantes, historial) muestra su error y **Reintentar** vuelve a cargar.
- [X] Todo el flujo se completa solo con teclado, con foco visible, y el diálogo atrapa y devuelve el foco.
- [X] A 375 px el formulario es de una columna, sin desplazamiento horizontal, y los controles miden al menos 44 px.
- [X] El rojo de marca no aparece como texto; errores y acción destructiva no dependen solo del color.

## Decisiones

- **Sí:** DOCENTE modifica y anula solo sus anotaciones; INSPECTOR cualquiera; DIRECTIVO ninguna. El Inspector es responsable de convivencia. El backend no lo comprueba: queda en pendientes.
- **No:** cualquiera modifica cualquiera (lo que el backend permite hoy). Un docente podría cambiar el texto de otro.
- **Sí:** una página por estudiante (`/anotaciones/estudiantes`) con historial y **Nueva anotación**. Sirve al Docente, que no tiene bandeja.
- **No:** formulario e historial con selectores separados. Duplica el paso de elegir estudiante.
- **Sí:** formulario en ruta propia (`/anotaciones/nueva`). Espacio para escribir, igual en móvil, y protegible contra salir sin guardar.
- **No:** formulario en panel lateral. Un clic fuera o Escape arriesgan perder lo escrito.
- **Sí:** confirmar al salir con cambios sin guardar.
- **No:** borradores en `sessionStorage`. Son datos de menores; SPEC 07 ya decidió no persistir datos de personas en el navegador.
- **Sí:** nombres solo de las filas visibles, en orden de matrícula, con límite de 4. Pocas llamadas y sin saltos en la lista.
- **No:** pedir todos los nombres y ordenar por apellido. Unas 120 llamadas por curso; queda como pendiente de backend.
- **Sí:** limitador de concurrencia en `shared/`, por encima de `PersonasService`. Revisa la decisión de SPEC 07 ("sin cola") solo para listas largas; la caché sigue igual.
- **Sí:** al guardar, volver al historial con aviso. Confirma el resultado en contexto.
- **No:** "Guardar y registrar otra". Acciones masivas quedan fuera de alcance.
- **Sí:** acciones de Modificar y Anular también en el panel de la bandeja para INSPECTOR, y botón "Registrar anotación" en su bandeja.
- **Sí:** solo periodos ABIERTO; selector de año solo si hay más de uno.
- **Sí:** historial ordenado en el cliente por `fechaCreacion`. Es una lista sin paginar; el contrato no dice el orden.
- **Sí:** botones de acción ocultos sin permiso, no deshabilitados. Un botón deshabilitado sin explicación confunde.
- **No:** editar categoría o gravedad. El backend solo acepta la descripción.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El backend no comprueba autoría ni que el actor sea el del token | La interfaz oculta las acciones según rol y autoría; queda en `docs/pendientes-backend.md`. |
| El backend rechaza `gravedad: null` y espera el campo ausente | Se prueba contra el backend real en el paso 2; si falla, se omite el campo y se anota la aclaración del contrato. |
| Otra persona anula la anotación mientras se edita | El 422 muestra el mensaje, conserva lo escrito y vuelve a pedir la anotación. |
| Un curso grande dispara muchas llamadas de nombres | Solo filas visibles, límite de 4 y caché de SPEC 07. Endpoint por lote queda como pendiente. |
| Un DOCENTE con varias asignaturas en un curso lo ve repetido | Los cursos se deduplican por `cursoId`. |
| Un DOCENTE abre por URL un curso que no es suyo | El curso se descarta y la URL se corrige con `replaceUrl`. |
| Cambiar de rol con el formulario abierto | El guard de salida pide confirmación; luego `rolGuard` aplica al nuevo rol. |

## Lo que **no** está en esta spec

- Notificaciones por anotación (B13).
- Editar categoría o gravedad.
- Acciones masivas y adjuntos.
- Búsqueda u orden de estudiantes por nombre.
- Historial de auditoría.
- Borradores guardados.
- Vistas para APODERADO, ESTUDIANTE e historial por estudiante para DIRECTIVO.

Cada uno, si se aborda, va en su propia spec.

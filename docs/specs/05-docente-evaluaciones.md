# Spec: Docente — Mis asignaciones y evaluaciones

**Rol(es):** DOCENTE
**Ruta:** `/docente/evaluaciones`
**Objetivo:** ver los cursos y asignaturas que dicta y crear evaluaciones en un subperiodo abierto.
**Viabilidad:** ⛔ Se implementa **después** de B6 (listar evaluaciones). Sin ese listado la pantalla queda coja, así que se espera al backend. La spec queda aprobada y lista para cuando B6 exista.

## Qué ve y qué puede hacer
- **Lista de asignaciones vigentes** del docente: una tarjeta por asignación con asignatura, curso (nivel y paralelo, por ejemplo "5.º Básico A") y fecha de inicio de vigencia.
- **Nueva evaluación** desde cada tarjeta: asignatura y curso ya vienen fijos; se eligen subperiodo, nombre, fecha y ponderación.
- **Evaluaciones de la asignación:** lista por subperiodo con nombre, fecha y ponderación; cada fila lleva a **Calificar** (spec 06). Requiere B6.

## Endpoints (solo los del contrato, `docs/api-contrato.md`)
| Acción | Endpoint | Notas |
|---|---|---|
| Mis asignaciones | `GET /api/academico/asignaciones-docente?docentePersonaRolId=` | Usa el rol activo; se filtran las `VIGENTE` |
| Nombre de asignatura | `GET /api/academico/asignaturas/{id}` | Con caché |
| Curso | `GET /api/academico/cursos/{id}` | Trae `nivelEducativoId`, `periodoAcademicoId`, `paralelo` |
| Nivel | `GET /api/academico/niveles-educativos/{id}` | Con caché |
| Subperiodos | `GET /api/academico/periodos-academicos/{periodoId}/subperiodos` | `periodoId` sale del curso; el campo de término viene como `fechatermino` |
| Crear evaluación | `POST /api/notas/evaluaciones` | `{ asignacionDocenteId, subperiodoAcademicoId, nombre, fecha, ponderacion }` |
| Ver evaluación | `GET /api/notas/evaluaciones/{id}` | |

## Reglas de negocio que aplican
- **Confirmado en el backend (ms-evaluaciones-notas):** solo se crea una evaluación si la asignación está `VIGENTE` y el subperiodo está `ABIERTO`; si no, responde 422 con su `mensaje`. Los subperiodos cerrados aparecen deshabilitados con el texto "Cerrado".
- **El backend no valida** que la fecha caiga dentro del subperiodo ni limita la ponderación. Esas validaciones las hace solo el frontend.
- **Ponderación:** el backend la guarda como **entero** sin rango. Decisión de producto: se interpreta como **porcentaje entero de 1 a 100**. El backend no exige que las ponderaciones de una asignatura sumen 100; la pantalla muestra la suma del subperiodo como ayuda ("Suman 80 %"), sin bloquear.
- Una asignación `NO_VIGENTE` no se ofrece para evaluar.

## Estados
- **Cargando:** esqueleto de tarjetas.
- **Vacío:** "Aún no tienes cursos asignados este año. Pídele a la secretaría que te asigne tus asignaturas".
- **Error:** "No pudimos cargar tus cursos", con **Reintentar**.
- **Sin permiso (403):** pantalla de sin permiso (un no docente no llega aquí).
- **Validaciones del formulario:** nombre obligatorio (máximo 150 caracteres, que es el límite del calendario); fecha obligatoria y dentro del subperiodo ("La fecha debe estar entre el 01-03-2026 y el 31-05-2026"); ponderación obligatoria, entera, de 1 a 100 ("Escribe un número entero entre 1 y 100").

## Diseño
- Referencia visual: tarjetas por asignación con título en Fraunces ("Matemática · 5.º Básico A"); formulario en un panel o diálogo.
- Responsive: escritorio primero; en móvil, una columna.
- Accesibilidad: el formulario nombra el subperiodo, y los deshabilitados explican por qué.

## Criterios de aceptación
- [ ] Un Docente con asignaciones ve una tarjeta por cada una, con nombres y no ids.
- [ ] Crear una evaluación válida muestra la confirmación y aparece en la lista de la asignación con un enlace a **Calificar**.
- [ ] Un subperiodo cerrado no se puede elegir.
- [ ] Una fecha fuera del rango muestra el error antes de enviar.
- [ ] Un Docente sin asignaciones ve el estado vacío.
- [ ] Probado contra el backend real con un docente que tenga asignaciones.

## Pendientes de backend detectados
- **B6:** listar evaluaciones por asignación y subperiodo.
- **Validaciones ausentes en el backend:** fecha dentro del subperiodo, rango de `ponderacion` y largo de `nombre` (hoy solo falla en la base de datos). Conviene agregarlas.
- **B16:** `fechatermino` con minúscula en `SubperiodoAcademicoResponse`.
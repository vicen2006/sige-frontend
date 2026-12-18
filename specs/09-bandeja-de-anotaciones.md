# SPEC 09 — Bandeja de anotaciones

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-17
> **Objetivo:** Que INSPECTOR y DIRECTIVO revisen en `/anotaciones` todas las anotaciones del establecimiento, las filtren y paginen desde la URL y vean el detalle en un panel lateral, sin poder modificarlas.

## Por qué esta spec

Es la primera pantalla con paginación del servidor y la primera que guarda su vista en la URL. Las decisiones sobre query params, `Pagina<T>` y el componente de paginación sirven para las próximas listas. Crear, modificar y anular anotaciones van en SPEC 10.

## Alcance

**Dentro:**

- `AnotacionesService` (`core/anotaciones/anotaciones.service.ts`): `listar(filtros, pagina, tamano)` y `obtener(id)`.
- Lectura y escritura de filtros en query params (`features/anotaciones/filtros-url.ts`), con corrección de valores inválidos.
- Página `/anotaciones`, ruta hija del `Shell` con `rolGuard('INSPECTOR', 'DIRECTIVO')` y título de pestaña "Anotaciones · SIGE Escolar".
- Ítem "Anotaciones" (icono `sige-anotacion`) en `MENU_POR_ROL` de INSPECTOR y DIRECTIVO (`core/layout/menu-por-rol.ts`).
- Tabla en escritorio y lista de tarjetas en móvil (`Pantalla.esEscritorio`), con la anotación más reciente primero. Columnas: estudiante (`PersonaNombre` con `estudianteId`), autor (`PersonaNombre` con `personaRolId`), categoría, gravedad, estado y fecha.
- Filtros combinables: estado (Vigentes / Anuladas / Todas), categoría, gravedad, desde, hasta y estudiante (como filtro activo removible).
- Filtro por estudiante **desde una anotación**: la acción "Ver solo a este estudiante" en la fila y en el panel fija el estudiante en la URL.
- Componente reutilizable `shared/paginacion/`: "Mostrando 21–40 de 135 anotaciones", **Anterior** / **Siguiente**, "Página 2 de 7" y tamaño de página 20, 50 o 100.
- Panel lateral de detalle (CDK, anclado a la derecha; pantalla completa en móvil), abierto desde la URL (`anotacion=<id>`).
- Estados: cargando, vacío sin filtros, vacío con filtros, error con **Reintentar** y sin permiso.
- Anotar en `docs/pendientes-backend.md` el orden del endpoint y la falta de listado de estudiantes.

**Fuera de alcance (para otras specs):**

- Crear, modificar y anular anotaciones (SPEC 10).
- Elegir un estudiante por curso (`GET /academico/cursos` y `GET /academico/matriculas?cursoId=`): spec futura.
- Buscar estudiantes por nombre o RUT (no hay endpoint).
- Exportar o imprimir.
- Ordenar por columnas (el backend no lo soporta).
- Vistas de anotaciones para DOCENTE, APODERADO y ESTUDIANTE (`GET /anotaciones/estudiante/{estudianteId}`).
- Historial de auditoría de una anotación.

## Modelo de datos

```ts
// core/http/pagina.ts — respuesta paginada del contrato
export interface Pagina<T> {
  contenido: T[];
  pagina: number;        // 0-based, como la API
  tamano: number;
  totalElementos: number;
  totalPaginas: number;
}
```

```ts
// core/anotaciones/anotaciones.models.ts — refleja AnotacionResponse de docs/api-contrato.md
export type EstadoAnotacion = 'VIGENTE' | 'ANULADA';
export type CategoriaAnotacion = 'POSITIVA' | 'NEGATIVA' | 'ACADEMICA';
export type GravedadAnotacion = 'LEVE' | 'GRAVE' | 'GRAVISIMA';

export interface Anotacion {
  id: number;
  estudianteId: number;
  autorPersonaRolId: number;
  categoria: CategoriaAnotacion;
  gravedad: GravedadAnotacion | null;   // el contrato no la marca nula, pero solo aplica a NEGATIVA
  descripcion: string;
  fechaCreacion: string;                 // fecha-hora ISO sin zona
  estado: EstadoAnotacion;
  motivoAnulacion: string | null;        // solo en ANULADA
}

export interface FiltrosAnotaciones {
  estado: EstadoAnotacion | 'TODAS';
  categoria: CategoriaAnotacion | null;
  gravedad: GravedadAnotacion | null;
  estudianteId: number | null;
  desde: string | null;                  // AAAA-MM-DD
  hasta: string | null;
}
```

Endpoints (solo los del contrato):

| Acción | Endpoint | Respuesta |
| --- | --- | --- |
| Listar | `GET /api/anotaciones/anotaciones` con `estado?`, `categoria?`, `gravedad?`, `estudianteId?`, `desde?`, `hasta?`, `page`, `size` | `Pagina<Anotacion>` |
| Detalle | `GET /api/anotaciones/anotaciones/{id}` | `Anotacion` |

Query params de la URL:

| URL | Valores | Se envía a la API como |
| --- | --- | --- |
| `estado` | ausente (= `VIGENTE`), `ANULADA`, `TODAS` | `estado`; se omite con `TODAS` |
| `categoria` | `POSITIVA`, `NEGATIVA`, `ACADEMICA` | `categoria` |
| `gravedad` | `LEVE`, `GRAVE`, `GRAVISIMA` | `gravedad` |
| `estudiante` | entero mayor que 0 | `estudianteId` |
| `desde`, `hasta` | AAAA-MM-DD | `desde`, `hasta` |
| `pagina` | desde 1, por defecto 1 | `page = pagina - 1` |
| `tamano` | 20, 50 o 100, por defecto 20 | `size` |
| `anotacion` | id de anotación | no se envía: abre el panel |

Reglas de filtros y URL:

- Por defecto se muestran solo las **vigentes**. "Todas" se guarda como `estado=TODAS`, porque la ausencia significa `VIGENTE`.
- Un valor inválido en la URL se ignora y la URL se corrige con `replaceUrl`.
- Los filtros se aplican **al cambiar**: cada cambio actualiza la URL y vuelve a `pagina=1`. Las fechas se aplican al completar una fecha válida.
- Elegir una gravedad **fija la categoría en NEGATIVA**. Elegir POSITIVA o ACADEMICA limpia la gravedad y la deshabilita, con la nota "Solo aplica a anotaciones negativas". Nunca se envía una combinación imposible.
- Si `desde` es posterior a `hasta`, no se consulta y aparece bajo el campo "La fecha inicial debe ser anterior a la final".
- Cambiar el tamaño de página vuelve a `pagina=1`. Si `pagina` es mayor que `totalPaginas` (y hay resultados), se corrige a la última con `replaceUrl`.
- **Limpiar filtros** deja la URL sin parámetros (vista por defecto).
- Filtros, paginación y panel usan `navigate` normal: **Atrás** del navegador vuelve a la vista anterior y cierra el panel.
- El orden lo da el backend (`fechaCreacion` descendente). El frontend no reordena.

Reglas del panel de detalle:

- Se abre al activar una fila (clic, Enter o Espacio) y agrega `anotacion=<id>` a la URL.
- Si la anotación está en la página cargada, se usa ese dato. Si no (enlace compartido o recarga), se pide `GET /api/anotaciones/anotaciones/{id}`.
- Muestra estudiante, autor, categoría, gravedad, estado, fecha, la descripción completa y el motivo de anulación si está ANULADA. Incluye la acción "Ver solo a este estudiante".
- Se cierra con **Cerrar**, con Escape y con un clic fuera. El foco vuelve a la fila que lo abrió (o al título de la página si se abrió desde la URL).
- Un 404 muestra dentro del panel "No encontramos esta anotación". Otros errores usan `EstadoError` con **Reintentar**.

Reglas de presentación:

- Etiquetas en `features/anotaciones/anotaciones.formato.ts`: Positiva, Negativa, Académica; Leve, Grave, Gravísima; Vigente, Anulada.
- Fecha `dd-mm-aaaa HH:mm` con `Intl` y `es-CL`, dentro de `<time datetime>`.
- La gravedad siempre se muestra con texto. GRAVE y GRAVISIMA usan `sige-rojo-alerta` y el icono `triangle-alert`, así que no dependen solo del color. El rojo de marca nunca es texto.
- Sin gravedad se muestra "—" con el texto "No aplica" para lectores de pantalla.
- Una ANULADA lleva la etiqueta "Anulada". No se tacha el texto y no se baja el contraste.
- El filtro de estudiante activo se muestra con `PersonaNombre` (avatar y nombre) y un botón "Quitar filtro de estudiante".
- Densidad según `docs/diseno-brief.md`: intermedia para Inspector y compacta para Directivo.

Textos de estados:

- **Cargando:** `EstadoCarga` con filas de esqueleto (tantas como el tamaño visible, máximo 10).
- **Vacío sin filtros** (solo la vista por defecto): "Aún no hay anotaciones vigentes" / "Cuando se registren anotaciones, aparecerán aquí."
- **Vacío con filtros:** "Ninguna anotación coincide con los filtros" / "Prueba con otros filtros o límpialos." con **Limpiar filtros**.
- **Error de carga:** `EstadoError` con el título "No pudimos cargar las anotaciones" y **Reintentar**.
- **Sin permiso:** `rolGuard` lleva a `/sin-permiso` (SPEC 06). Si el backend responde 403, `EstadoError` muestra el mensaje de `describirError`.

## Plan de implementación

1. Crear `core/http/pagina.ts` y `core/anotaciones/anotaciones.models.ts`. Agregar los dos pendientes a `docs/pendientes-backend.md`.
2. Crear `core/anotaciones/anotaciones.service.ts` con `listar` y `obtener`. Pruebas con `HttpTestingController`: arma los params correctos; omite los nulos y `TODAS`; `page` es 0-based; `obtener` llama a `/{id}`.
3. Crear `features/anotaciones/filtros-url.ts` (`leerFiltros(params)` y `aQueryParams(filtros, pagina, tamano)`) y `features/anotaciones/anotaciones.formato.ts`. Pruebas: valores por defecto; valores inválidos se descartan; gravedad fuerza NEGATIVA; `desde` posterior a `hasta` se detecta; tamaño fuera de 20/50/100 vuelve a 20; `TODAS` se conserva; etiquetas y formato de fecha.
4. Crear `shared/paginacion/`. Pruebas: "Mostrando 1–20 de 135", "Mostrando 121–135 de 135"; **Anterior** deshabilitado en la primera y **Siguiente** en la última; cambiar el tamaño emite el nuevo valor.
5. Registrar la ruta `anotaciones` en `app.routes.ts` con `rolGuard('INSPECTOR', 'DIRECTIVO')` y agregar el ítem en `menu-por-rol.ts`. Crear `features/anotaciones/bandeja-anotaciones/` con la tabla y los estados cargando, error y vacío, leyendo la vista por defecto. Pruebas: el guard deja pasar solo a esos roles; el menú muestra el ítem solo a ellos; cada estado; **Reintentar** vuelve a pedir.
6. Crear `features/anotaciones/filtros-anotaciones/` conectado a la URL, con el filtro de estudiante y **Limpiar filtros**. Pruebas: cambiar un filtro cambia la URL y hace la petición; gravedad y categoría se comportan según las reglas; vacío con filtros y sin filtros muestran textos distintos.
7. Conectar la paginación a la página. Pruebas: cambiar página o tamaño cambia la URL y la petición; cambiar un filtro vuelve a la página 1; una página fuera de rango se corrige a la última.
8. Crear `features/anotaciones/detalle-anotacion/` (panel con CDK). Pruebas: abre desde la fila y desde `anotacion=` en la URL; usa la fila cargada sin pedir; pide por id si no está; 404 muestra "No encontramos esta anotación"; Escape cierra y devuelve el foco; "Ver solo a este estudiante" fija el filtro y cierra el panel.
9. Agregar la vista móvil en tarjetas y aplicar el diseño del brief con `/impeccable` en modo Operate: tabla sin tarjetas anidadas, tokens `sige-*`, Fraunces en títulos y Atkinson Hyperlegible Next en el texto, densidad por rol del brief, foco visible y objetivos de al menos 44 px en móvil. Verificación: capturas a 375 y 1280 px con datos, vacía, con error y con el panel abierto.

## Criterios de aceptación

- [X] `ng build` sin errores ni advertencias nuevas y `npm test` pasa todas las pruebas.
- [X] Probado contra el backend real: la tabla coincide con la respuesta del endpoint y la primera fila es la más reciente.
- [X] DOCENTE, APODERADO, ESTUDIANTE y ADMINISTRATIVO no ven el ítem "Anotaciones" y al entrar a `/anotaciones` llegan a `/sin-permiso`.
- [X] Sin parámetros en la URL se ven solo las vigentes.
- [X] Recargar la página con filtros, página y tamaño conserva la misma vista.
- [X] Abrir un enlace con `anotacion=<id>` muestra el panel de esa anotación, aunque no esté en la página cargada.
- [X] Elegir una gravedad deja la categoría en Negativa; elegir Positiva o Académica deshabilita la gravedad.
- [X] Con `desde` posterior a `hasta` no se hace ninguna petición y se ve el mensaje bajo el campo.
- [X] Cambiar cualquier filtro o el tamaño vuelve a la página 1.
- [X] El texto "Mostrando X–Y de Z" es correcto en la primera, una intermedia y la última página.
- [X] Los tamaños 20, 50 y 100 cambian la cantidad de filas.
- [X] "Ver solo a este estudiante" filtra por ese estudiante y el filtro se puede quitar.
- [X] El vacío con filtros ofrece **Limpiar filtros**, y este vuelve a la vista por defecto.
- [X] Con el backend apagado se ve el error y **Reintentar** vuelve a cargar.
- [X] La gravedad se distingue sin color (texto e icono) y el rojo de marca no aparece como texto.
- [X] El panel se abre con teclado, Escape lo cierra y el foco vuelve a la fila.
- [X] **Atrás** del navegador cierra el panel abierto.
- [X] A 375 px se ven tarjetas, sin desplazamiento horizontal.
- [X] Un mismo estudiante en varias filas no repite peticiones de nombre (caché de SPEC 07).

## Decisiones

- **Sí:** filtro por estudiante solo desde una anotación. No hay listado de estudiantes en el backend y no se inventa uno.
- **No (por ahora):** selector de curso y estudiantes matriculados. Funciona con el contrato, pero cuesta unas 3 llamadas por estudiante; va en su propia spec.
- **Sí:** solo vigentes por defecto. Las anuladas son ruido en el trabajo diario.
- **Sí:** `estado=TODAS` explícito en la URL, porque la ausencia significa vigentes.
- **Sí:** elegir gravedad fija NEGATIVA. Así nunca se pide una combinación imposible.
- **Sí:** filtros que se aplican al cambiar, sin botón Aplicar. Menos clics y sin estado "sin aplicar".
- **Sí:** panel en la URL. Permite recargar y compartir, y **Atrás** lo cierra.
- **No:** ordenar en el cliente. Con paginación del servidor, reordenar una página engaña; el backend ya ordena por `fechaCreacion` descendente.
- **Sí:** página 1-based en la URL. Es más legible al compartir; la conversión a `page` está en un solo lugar.
- **Sí:** `Pagina<T>` genérico en `core/http/` y paginación en `shared/`. Vendrán otras listas paginadas.
- **No:** columna de descripción en la tabla. Va completa en el panel.
- **Sí:** densidad del brief (Inspector intermedia, Directivo compacta) por sobre lo pedido al crear la spec. El brief manda.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Una página de 100 filas dispara muchas llamadas de nombres (hasta 3 por estudiante y 2 por autor) | Caché de SPEC 07; el endpoint de nombres por lote ya figura como deuda. |
| El orden por `fechaCreacion` no está en el contrato | Queda anotado en `docs/pendientes-backend.md` y un criterio lo verifica contra el backend real. |
| `gravedad` o `motivoAnulacion` llegan nulos aunque el contrato dice `string` | Se tipan nulables; si se confirma, se anota la aclaración del contrato. |
| Una anotación se anula entre la carga de la tabla y la apertura del panel | Al venir por URL se pide fresca; desde la tabla se muestra lo cargado. Aceptado (no hay edición en esta spec). |
| Un enlace compartido apunta a una página que ya no existe | La página se corrige a la última con resultados. |

## Lo que **no** está en esta spec

- Crear, modificar y anular anotaciones (SPEC 10).
- Elegir estudiante por curso o buscarlo por nombre.
- Exportar o imprimir.
- Ordenar por columnas.
- Vistas de anotaciones para docente, apoderado y estudiante.
- Historial de auditoría.

Cada uno, si se aborda, va en su propia spec.

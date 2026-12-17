# SPEC 08 — Notificaciones

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 05, SPEC 06
> **Fecha:** 2026-12-17
> **Objetivo:** Que cualquier persona con sesión vea sus notificaciones desde una campana en la cabecera y en `/notificaciones`, y pueda marcarlas como leídas.

## Por qué esta spec

Hoy las notificaciones pertenecen a la **persona** (`destinatarioPersonaId`), no al rol, y no indican de qué elemento vienen. La decisión de producto es separarlas por rol y poder abrir su origen, pero eso depende de B13 (`docs/pendientes-backend.md`). Esta spec construye lo que el contrato ya permite y deja fuera lo que depende de B13.

## Alcance

**Dentro:**

- `NotificacionesService`: carga la lista de la persona de la sesión, cuenta las no leídas, marca como leída (una o todas) y refresca cada 60 segundos.
- Formateador de fecha relativa en `shared/` ("hace 2 horas", "ayer", "3 de diciembre").
- Componente `NotificacionItem`, usado por el panel y por la página.
- Página `/notificaciones`, para todos los roles, con sus estados cargando, vacío y error.
- Campana en la cabecera del `Shell` (SPEC 05) con contador de no leídas. En escritorio abre un panel (CDK overlay); en móvil lleva a `/notificaciones`.
- Anotar en `docs/pendientes-backend.md` la falta de catálogo de `tipoEvento`.

**Fuera de alcance (para otras specs):**

- Separar las notificaciones por rol y cambiar la lista al cambiar de rol (depende de B13).
- Abrir el elemento de origen de una notificación (depende de B13).
- Iconos o textos distintos según `tipoEvento` (no hay catálogo en el contrato).
- Paginación de la lista.
- Notificaciones en tiempo real (push, WebSocket o SSE).
- Un endpoint masivo para marcar todas como leídas.
- Crear notificaciones desde el frontend (`POST` no expuesto).

## Modelo de datos

```ts
// core/notificaciones/notificaciones.models.ts
export type EstadoNotificacion = 'ENVIADA' | 'LEIDA';

// Refleja NotificacionResponse de docs/api-contrato.md
export interface Notificacion {
  id: number;
  destinatarioPersonaId: number;
  tipoEvento: string;
  contenido: string;
  estado: EstadoNotificacion;
  fechaCreacion: string;        // ISO
  fechaLectura: string | null;  // el contrato dice string; para ENVIADA puede venir nula
}

export type EstadoCargaNotificaciones = 'inicial' | 'cargando' | 'listo' | 'error';
```

```ts
// shared/fecha-relativa.ts
export function formatearFechaRelativa(iso: string, ahora: Date): string;
```

Endpoints (solo los del contrato):

| Acción | Endpoint | Respuesta |
| --- | --- | --- |
| Listar | `GET /api/comunicaciones/notificaciones/destinatario/{destinatarioPersonaId}` | lista de `NotificacionResponse` |
| Marcar leída | `PATCH /api/comunicaciones/notificaciones/{id}/marcar-leida` | 204 sin cuerpo |

Reglas del servicio (`core/notificaciones/notificaciones.service.ts`, `providedIn: 'root'`):

- Señales públicas: `notificaciones` (ordenadas por `fechaCreacion`, la más reciente primero), `estado`, `error`, `sinLeer` (cantidad de `ENVIADA`) y `recientes` (las 5 primeras, leídas o no).
- `destinatarioPersonaId` es siempre el `personaId` de la sesión.
- **Marcar leída es optimista:** la fila pasa a `LEIDA` y el contador baja al instante. Si el `PATCH` falla, la fila vuelve a `ENVIADA` y guarda el error para mostrarlo junto a ella.
- **Marcar todas:** repite el `PATCH` por cada `ENVIADA` cargada, con un máximo de **3 a la vez**. Si algunas fallan, las demás siguen; al final devuelve cuántas fallaron.
- **Refresco:** cada 60 segundos solo con la pestaña visible, y una vez al volver a la pestaña (`visibilitychange`). Un fallo del refresco no cambia `estado` ni borra la lista: se conserva la anterior sin aviso.
- **Refrescar no pisa un marcado en curso:** una notificación con `PATCH` pendiente conserva su estado local.
- **Al cerrar sesión** se detiene el refresco y se vacía la lista. Sin sesión no hay peticiones.

Reglas de presentación:

- **Fecha:** menos de 1 minuto "hace un momento"; menos de 1 hora "hace N minutos"; mismo día "hace N horas"; día anterior "ayer"; menos de 7 días "hace N días"; desde 7 días "3 de diciembre" (con año si no es el actual). Va en `<time datetime>` con la fecha y hora completas en `title`. Usa `Intl` con `es-CL`.
- **No leída:** punto de color, contenido en negrita y el texto "Sin leer" para lectores de pantalla. No depende solo del color.
- **Icono:** todas usan `bell` mientras no exista el catálogo de `tipoEvento`. El `contenido` se muestra tal cual.
- **La fila no es interactiva.** Cada no leída tiene el botón **Marcar como leída**.
- **Contador:** muestra el número de no leídas, "99+" desde 100, y se oculta en 0. El botón de la campana se llama "Notificaciones, N sin leer" (o "Notificaciones" si no hay).

Textos de estados:

- **Cargando:** `EstadoCarga` de tres filas.
- **Vacío:** "No tienes notificaciones nuevas" / "Cuando haya novedades de tus cursos, las verás aquí."
- **Error de carga:** `EstadoError` con el título "No pudimos cargar tus notificaciones" y **Reintentar**.
- **Error al marcar una:** el mensaje de `describirError`, con el icono `circle-alert`, junto a la fila.
- **Error al marcar todas:** "No pudimos marcar N notificaciones." con **Reintentar**.
- **Sin permiso:** no aplica (cualquier usuario autenticado).

## Plan de implementación

1. Crear `core/notificaciones/notificaciones.models.ts` y `shared/fecha-relativa.ts` con `formatearFechaRelativa`. Agregar a `docs/pendientes-backend.md` el catálogo de `tipoEvento` y la nulidad de `fechaLectura`. Pruebas: un caso por cada tramo de la regla de fecha, incluido el cambio de día ("ayer" a las 00:30) y una fecha de otro año.
2. Crear `core/notificaciones/notificaciones.service.ts` con `cargar()`, `notificaciones`, `estado`, `error`, `sinLeer` y `recientes`. Pruebas con `HttpTestingController`: llama con el `personaId` de la sesión; ordena de la más reciente a la más antigua; `sinLeer` cuenta solo `ENVIADA`; `recientes` tiene como máximo 5; un error deja `estado` en `error`; al cerrar sesión la lista se vacía.
3. Agregar `marcarLeida(id)` y `marcarTodas()`. Pruebas: el contador baja antes de la respuesta; un fallo revierte la fila y guarda el error; `marcarTodas` con 7 no leídas nunca tiene más de 3 peticiones abiertas; con 2 fallos devuelve 2 y las otras 5 quedan leídas.
4. Agregar el refresco automático. Pruebas con `fakeAsync`: pide de nuevo a los 60 segundos con la pestaña visible; no pide con la pestaña oculta; pide al volver a la pestaña; un fallo del refresco conserva la lista y no cambia `estado`; un marcado pendiente no se pisa; sin sesión no hay peticiones.
5. Crear `features/notificaciones/notificacion-item/`. Pruebas: muestra contenido y fecha relativa en `<time>`; una no leída tiene el texto "Sin leer" y el botón **Marcar como leída**; una leída no tiene ninguno de los dos; pulsar el botón llama a `marcarLeida`; un error de marcado se muestra junto a la fila.
6. Crear `features/notificaciones/pagina-notificaciones/` y registrar `notificaciones` como ruta hija del `Shell` sin `rolGuard`, con título de pestaña "Notificaciones · SIGE Escolar". Muestra los estados cargando, vacío y error, la lista con `@for` por `id`, y **Marcar todas como leídas** solo si hay no leídas. Pruebas: cada estado; **Reintentar** vuelve a cargar; el botón de marcar todas y su aviso de fallos.
7. Crear `features/notificaciones/campana/` e integrarla en la cabecera del `Shell`. En móvil (`Pantalla.esEscritorio` falso) es un enlace a `/notificaciones`. Pruebas: el contador muestra el número, "99+" y se oculta en 0; el nombre accesible incluye la cantidad; en móvil navega a `/notificaciones`.
8. Agregar el panel de escritorio con CDK overlay: las 5 recientes, sus estados y el enlace **Ver todas**. Escape y un clic fuera lo cierran y el foco vuelve a la campana. Pruebas: abre y cierra con teclado; muestra como máximo 5; **Ver todas** navega y cierra el panel; marcar desde el panel baja el contador.
9. Aplicar el diseño del brief: lista sobre fondo blanco sin tarjetas anidadas, tokens `sige-*`, Fraunces en títulos y Atkinson en el texto, contador legible sobre su fondo, foco visible y botones de al menos 44 px. Verificación: capturas de la campana con y sin contador, del panel y de `/notificaciones` (con datos, vacía y con error) a 375 y 1280 px.

## Criterios de aceptación

- [X] `ng build` sin errores ni advertencias nuevas y `npm test` pasa todas las pruebas.
- [X] Probado contra el backend real con una persona que tiene notificaciones: la lista y el contador coinciden con las `ENVIADA` del backend.
- [X] Marcar una como leída baja el contador al instante, desde el panel y desde `/notificaciones`.
- [X] Con el backend apagado, marcar una como leída la devuelve a "sin leer" y muestra el error junto a la fila.
- [X] **Marcar todas como leídas** deja el contador en 0 y nunca tiene más de 3 peticiones a la vez (pestaña Red).
- [X] Con la pestaña visible se refresca cada 60 segundos; con la pestaña oculta no hay peticiones.
- [X] El refresco no hace parpadear la lista ni mueve el desplazamiento de la página.
- [X] Un fallo del refresco no muestra aviso y conserva la lista.
- [X] Las no leídas se distinguen sin color (negrita y texto "Sin leer").
- [X] Un lector de pantalla anuncia la campana como "Notificaciones, 3 sin leer".
- [X] En escritorio el panel se abre y se cierra con teclado, Escape lo cierra y el foco vuelve a la campana.
- [X] En móvil la campana lleva a `/notificaciones`.
- [X] Al cerrar sesión y entrar con otra persona no queda ninguna notificación de la anterior.
- [X] Sin notificaciones se ve el estado vacío; con error de carga se ve el mensaje y **Reintentar**.
- [X] A 375 px no hay desplazamiento horizontal y los botones miden al menos 44 px de alto.

## Decisiones

- **Sí:** mostrar todas las notificaciones de la persona con cualquier rol activo. Separarlas por rol exige B13.
- **No:** abrir el elemento de origen. El contrato no trae `entidadOrigenTipo` ni `entidadOrigenId` (B13).
- **Sí:** la fila no es interactiva y marcar es un botón explícito. Un clic que parece navegar y no navega confunde.
- **Sí:** un solo icono (`bell`) para todas. No hay catálogo de `tipoEvento` y no se inventan valores.
- **Sí:** marcar todas con 3 peticiones a la vez, siguiendo ante fallos. No hay endpoint masivo y no se satura el backend.
- **No:** endpoint masivo en el backend. Queda fuera del alcance del proyecto.
- **Sí:** marcado optimista con reversión. El contador responde al instante y un fallo no deja datos falsos.
- **Sí:** consulta cada 60 segundos solo con la pestaña visible. No hay push y así no se consulta en segundo plano.
- **No:** paginar. El endpoint devuelve todo; se revisa si las listas crecen.
- **Sí:** fecha relativa hasta 7 días y después fecha absoluta. "Hace 3 semanas" es menos útil que una fecha.
- **Sí:** un único servicio con señales para la campana y la página. Ambas muestran el mismo contador sin peticiones duplicadas.
- **Sí:** el panel solo en escritorio. En móvil un panel flotante es incómodo; la página cumple el mismo fin.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Una persona con varios roles ve notificaciones de todos sus roles | Aceptado hasta B13; queda anotado en `docs/pendientes-backend.md`. |
| La lista crece mucho y la respuesta es lenta | Se acepta sin paginar; si pasa, se pide paginación al backend. |
| Marcar todas con muchas no leídas tarda | 3 a la vez; el contador baja de forma optimista. |
| `fechaLectura` llega nula aunque el contrato dice `string` | Se tipa `string \| null` y queda anotado como pendiente del contrato. |
| El refresco reemplaza un marcado optimista en curso | Las notificaciones con `PATCH` pendiente conservan su estado local; hay una prueba. |
| `contenido` viene muy largo | Se muestra completo con ajuste de línea; en el panel se corta a 3 líneas. |

## Lo que **no** está en esta spec

- Separación por rol y cambio de lista al cambiar de rol (B13).
- Abrir el elemento de origen (B13).
- Iconos por `tipoEvento`.
- Paginación.
- Notificaciones en tiempo real.
- Endpoint masivo para marcar todas.

Cada uno, si se aborda, va en su propia spec.

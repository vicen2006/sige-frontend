# SPEC 06 — Estados compartidos y páginas de sistema

> **Estado:** Implementado
> **Depende de:** SPEC 02, SPEC 05
> **Fecha:** 2026-11-17
> **Objetivo:** Dar a todas las pantallas los mismos componentes para los estados cargando, vacío y error, una traducción única de los errores del backend a mensajes claros, y las páginas "sin permiso" y "no encontrado".

## Alcance

**Dentro:**

- Componentes presentacionales `EstadoCarga`, `EstadoVacio` y `EstadoError`.
- Función `describirError(error)` que convierte cualquier error de una petición en un tipo y un mensaje para la persona.
- Páginas `/sin-permiso` y "no encontrado" (ruta comodín), dentro del `Shell`.
- La portada de cada rol (SPEC 05) pasa a usar `EstadoVacio` para su mensaje de "panel en preparación".

**Fuera de alcance (para otras specs):**

- Diálogo de confirmación, avisos breves (toast), insignias de estado, campo de formulario y formateadores de nota y fecha: se crean con la primera spec que los necesite, para no construir piezas sin uso.
- Un interceptor que muestre avisos automáticos ante cualquier error.
- Páginas de error a pantalla completa para fallos del servidor y modo sin conexión.
- Los mensajes específicos del login, que ya están en la SPEC 03.

## Modelo de datos

```ts
// core/http/mensaje-error.ts
export type TipoError =
  | 'sesion' | 'permiso' | 'no-encontrado' | 'solicitud-invalida'
  | 'regla' | 'conexion' | 'inesperado';

export interface ErrorDescrito { tipo: TipoError; mensaje: string; reintentable: boolean; }

export function describirError(error: unknown): ErrorDescrito;
```

Tabla de traducción (el texto que se muestra siempre es de la aplicación, salvo el caso de `regla`):

| Qué llega | `tipo` | Mensaje | ¿Reintentable? |
| --- | --- | --- | --- |
| HTTP 401 | `sesion` | "Tu sesión terminó. Vuelve a ingresar." | no |
| HTTP 403 | `permiso` | "No tienes permiso para hacer esto." | no |
| HTTP 404 | `no-encontrado` | "No encontramos lo que buscas." | no |
| HTTP 400 | `solicitud-invalida` | "Revisa los datos e inténtalo de nuevo." | no |
| HTTP 409 o 422 con `mensaje` válido | `regla` | el `mensaje` del backend, tal cual | no |
| HTTP 409 o 422 sin `mensaje` válido | `regla` | "No se pudo completar la acción." | no |
| HTTP 0 (sin respuesta) | `conexion` | "No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo." | sí |
| HTTP 500 o más, o cualquier otro error | `inesperado` | "Algo salió mal de nuestro lado. Inténtalo de nuevo en un momento." | sí |

Un `mensaje` del backend es **válido** si es un texto no vacío, de hasta 300 caracteres y **no contiene la palabra "Exception"** (algunos mensajes del backend todavía la dejan escapar y nunca deben verse).

Componentes (todos independientes y sin servicios):

- **`EstadoCarga`:** entradas `filas` (por defecto 3) y `etiqueta` (por defecto "Cargando…"). Dibuja filas de esqueleto con `role="status"`. La animación se desactiva con `prefers-reduced-motion`.
- **`EstadoVacio`:** entradas `titulo`, `mensaje` e `icono` (opcional). Tiene un espacio para la acción sugerida (`<ng-content>`), por ejemplo un botón.
- **`EstadoError`:** entradas `error` (cualquier valor) y `titulo` (opcional, por defecto "No pudimos cargar esto"); salida `reintentar`. Usa `describirError` para el mensaje; el botón **Reintentar** aparece solo si el error es reintentable. El contenedor es `role="alert"` y el icono es `circle-alert` en el rojo de alerta.

Páginas de sistema:

- `/sin-permiso`: título "No tienes permiso para ver esto", frase "Tu rol actual no puede entrar a esta página." y el botón **Volver al inicio** (al inicio del rol activo). Icono `lock`. Título de pestaña "Sin permiso · SIGE Escolar".
- Ruta comodín `**`: título "No encontramos esa página", frase "Puede que la dirección esté mal escrita o que la página ya no exista." y el botón **Ir al inicio**. Icono `search`. Título de pestaña "Página no encontrada · SIGE Escolar".
- Ambas son rutas hijas del `Shell`, así que se ven con la cabecera y el menú. Una persona sin sesión que abre una dirección desconocida pasa antes por el `sesionGuard` y va a `/login`, con `retorno`.

## Plan de implementación

1. Crear `core/http/mensaje-error.ts` con `describirError`. Pruebas en `mensaje-error.spec.ts`: un caso por cada fila de la tabla; `mensaje` del backend con la palabra "Exception" (se descarta); `mensaje` de más de 300 caracteres; `mensaje` vacío; un error que no es HTTP; un `HttpErrorResponse` sin cuerpo.
2. Crear `shared/estado-carga/`. Pruebas: dibuja la cantidad de filas pedida, tiene `role="status"` y la etiqueta accesible, y la etiqueta por defecto es "Cargando…".
3. Crear `shared/estado-vacio/`. Pruebas: muestra título y mensaje, el icono es opcional, y el contenido proyectado (un botón) aparece.
4. Crear `shared/estado-error/`. Pruebas: usa el mensaje de `describirError`; con error de conexión muestra **Reintentar** y emite `reintentar` al pulsarlo; con 403, 404 y 401 no muestra el botón; el contenedor tiene `role="alert"`; el título personalizado reemplaza al de por defecto.
5. Crear `features/sistema/sin-permiso/` y `features/sistema/no-encontrado/`, registrarlas como rutas hijas del `Shell` (la comodín al final) y cambiar el texto de la portada de rol para que use `EstadoVacio`. Pruebas con el enrutador de prueba: `rolGuard` de un rol distinto aterriza en `/sin-permiso`; una dirección desconocida con sesión muestra la página de no encontrado; el botón de cada página lleva al inicio del rol activo.
6. Aplicar el diseño del brief a los tres componentes y a las dos páginas: contenido centrado con aire generoso, iconos de 40 px del kit, títulos en Fraunces y texto en Atkinson, el rojo de alerta solo en el icono del error, foco visible en los botones. Verificación: capturas de `/sin-permiso`, de una dirección inexistente y de una portada (que ya usa `EstadoVacio`) a 375 y a 1280 px.

## Criterios de aceptación

- [X] `ng build` sin errores ni advertencias nuevas y `npm test` pasa todas las pruebas.
- [X] Un 403 produce "No tienes permiso para hacer esto." y nunca un código ni texto técnico.
- [X] Un 422 con un mensaje claro del backend muestra ese mensaje tal cual.
- [X] Un mensaje del backend que contiene "Exception" nunca se muestra; en su lugar sale el texto genérico.
- [X] Un error de conexión (backend apagado) y un 500 muestran su mensaje y el botón **Reintentar**.
- [X] 401, 403 y 404 no muestran el botón **Reintentar**.
- [X] `EstadoCarga` se anuncia como estado y su animación se detiene con "reducir movimiento".
- [X] Probado contra el backend real: un Apoderado que escribe la dirección de la portada de Directivo llega a `/sin-permiso`.
- [X] Con sesión, una dirección inexistente muestra la página de no encontrado dentro del marco de la aplicación.
- [X] Sin sesión, una dirección inexistente lleva a `/login` con `retorno`.
- [X] Los botones **Volver al inicio** e **Ir al inicio** llevan al inicio del rol activo.
- [X] La portada de cada rol usa `EstadoVacio`.
- [X] Todo se puede usar con teclado y el foco se ve en los botones.
- [X] A 375 px de ancho no hay desplazamiento horizontal y los botones miden al menos 44 px de alto.

## Decisiones

- **Sí:** un solo lugar (`describirError`) para traducir errores. Cada pantalla recibe un mensaje consistente y no tiene que interpretar códigos.
- **Sí:** mostrar el `mensaje` del backend solo en 409 y 422, que son reglas de negocio pensadas para la persona. En los demás casos el texto es de la aplicación.
- **Sí:** filtrar los mensajes con "Exception", un defecto conocido del backend, para que no lleguen a la pantalla.
- **No:** construir ya el diálogo, el aviso, la insignia, el campo de formulario ni los formateadores. Se crean con la primera pantalla que los use, así se diseñan con un caso real.
- **Sí:** las páginas de sistema dentro del `Shell`, para que la persona conserve el menú y pueda volver.
- **Sí:** los componentes de estado son presentacionales y no hacen peticiones.
- **No:** un interceptor que abra avisos por cada error. Cada pantalla decide cómo mostrar el suyo.
- **Sí:** el rojo de alerta solo en el icono del estado de error, nunca en los textos corridos.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `EstadoCarga` y `EstadoError` no se ven en ninguna pantalla hasta la primera funcionalidad | Las pruebas cubren su comportamiento; la revisión visual se hace con la primera pantalla que los use. |
| El backend responde 500 en vez de 404 para rutas inexistentes | `describirError` lo trata como error inesperado y reintentable; no se intenta adivinar. Queda como pendiente del backend. |
| Un `mensaje` del backend es poco claro para la persona | Se muestra igual si pasa el filtro; si molesta en una pantalla, se mejora en el backend. |
| Mostrar mensajes de backend que revelen datos internos | El filtro descarta los que contienen "Exception" y los demasiado largos; los 5xx nunca muestran el mensaje del backend. |

## Lo que **no** está en esta spec

- Diálogo de confirmación, avisos, insignias, campo de formulario y formateadores de nota y fecha.
- Avisos automáticos por interceptor.
- Modo sin conexión y páginas de error a pantalla completa.
- Mensajes del login (SPEC 03).

Cada uno, si se aborda, va en su propia spec.
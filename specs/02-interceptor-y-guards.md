# SPEC 02 — Interceptor y guards

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-02
> **Objetivo:** Que cada petición al backend lleve el token de la sesión, que un 401 o el cierre de la sesión devuelvan a la persona a `/login`, y que las rutas queden protegidas según la sesión y el rol activo.

## Alcance

**Dentro:**

- Interceptor funcional `authInterceptor`: agrega `Authorization: Bearer <token>` a las peticiones a la API, salvo al login.
- Ante un 401 de una petición hecha con la sesión vigente, cierra la sesión con motivo `rechazada`.
- Servicio `RedireccionSesion`: cada vez que la sesión se pierde (token vencido, 401 o cierre voluntario) lleva a `/login`; con `retorno` cuando el cierre no fue voluntario.
- `sesionGuard`: sin sesión → `/login`; con sesión pero sin rol activo → `/elegir-rol`; ambos con `retorno`.
- `rolGuard(...roles)`: deja pasar solo si el rol activo es uno de los indicados; si no, `/sin-permiso`.
- `INICIO_POR_ROL`: la ruta de inicio de cada rol.
- `rutaRetornoSegura`: valida que un `retorno` sea una ruta interna de la aplicación.
- Registro del interceptor y del servicio de redirección en `app.config.ts`.

**Fuera de alcance (para otras specs):**

- Pantalla de login y el guard que saca de `/login` a quien ya tiene sesión (SPEC 03).
- `elegirRolGuard`, `cambiarRol` y la pantalla `/elegir-rol` (SPEC 04).
- El marco (`Shell`), las portadas de rol y el registro de las rutas con sus guards (SPEC 05).
- La página `/sin-permiso`, la de "no encontrado" y los mensajes de error de las pantallas (SPEC 06). Este interceptor no muestra avisos.
- Reintentos de peticiones, renovación de token y cola de peticiones pendientes: no existe `POST /auth/refresh`.
- Manejo del 403: el rol no se cierra por un 403; cada pantalla lo muestra con la SPEC 06.

## Modelo de datos

```ts
// core/auth/rutas.ts
import { Rol } from './auth.models';

export const INICIO_POR_ROL: Record<Rol, string> = {
  DIRECTIVO: '/directivo',
  ADMINISTRATIVO: '/administrativo',
  DOCENTE: '/docente',
  INSPECTOR: '/inspector',
  APODERADO: '/apoderado',
  ESTUDIANTE: '/estudiante',
};

/** Devuelve el retorno si es una ruta interna segura; si no, null. */
export function rutaRetornoSegura(retorno: string | null | undefined): string | null;
```

```ts
// core/auth/guards.ts
export const sesionGuard: CanActivateFn;
export function rolGuard(...roles: Rol[]): CanActivateFn;
```

```ts
// core/auth/auth.interceptor.ts
export const authInterceptor: HttpInterceptorFn;

// core/auth/redireccion-sesion.ts
@Injectable({ providedIn: 'root' })
export class RedireccionSesion { /* effect sobre estaAutenticado */ }
```

Reglas:

- **`rutaRetornoSegura`:** es segura una cadena que empieza con `/`, no con `//` ni `/\`, sin esquema ni host, sin caracteres de control, y que no apunta a `/login` ni a `/elegir-rol`. Una cadena vacía, `null`, `undefined` o `/` no es útil como retorno y devuelve `null`.
- **Interceptor, qué peticiones toca:** solo las cuyo URL empieza con `ENTORNO.apiUrl + '/'` y no son `POST /api/identidad/auth/login`. Las demás pasan sin cambios. Nunca se envía el token fuera de la API.
- **Interceptor, token:** se lee de `AuthService.sesion()` al momento de enviar. Sin sesión, la petición sale sin `Authorization`.
- **Interceptor, 401:** solo si la petición llevaba token **y** ese token es el de la sesión actual, se llama a `cerrarSesion('rechazada')`. El error se vuelve a lanzar tal cual, para que la pantalla que pidió los datos no quede esperando. Un 401 de la petición de login no cierra nada (no hay sesión que cerrar) y llega a la pantalla de login. Varios 401 simultáneos cierran la sesión una sola vez, porque `cerrarSesion` no hace nada si ya no hay sesión.
- **Interceptor, otros errores:** 403, 404, 5xx y errores de red se propagan sin tocar la sesión.
- **`RedireccionSesion`:** observa `estaAutenticado()` con un `effect`. Cuando pasa de `true` a `false` navega a `/login`. Si el motivo (`motivoCierre()`) es `vencida` o `rechazada`, agrega `?retorno=<ruta actual>` siempre que `rutaRetornoSegura` la acepte; si el cierre es voluntario, va a `/login` sin `retorno`. Si la persona ya está en `/login`, no navega. Al arrancar sin sesión no hace nada (eso lo resuelve `sesionGuard`). Es el único lugar que navega tras perder la sesión: así `AuthService` sigue sin usar el `Router` (SPEC 01) y las pantallas (SPEC 04 y SPEC 05) solo llaman a `cerrarSesion()`.
- **`sesionGuard`:**
  - Sin sesión → `/login`, con `retorno` igual a la URL que se intentó abrir (si es segura).
  - Con sesión y sin rol activo (varios roles, sin elegir) → `/elegir-rol`, con el mismo `retorno`.
  - Con sesión y rol activo → deja pasar.
  - Devuelve `UrlTree`, no navega por su cuenta.
- **`rolGuard(...roles)`:** deja pasar si `rolActivo()?.rol` está en `roles`. Si no (incluido el caso sin rol activo) devuelve el `UrlTree` de `/sin-permiso`. Se usa siempre dentro de una ruta que ya pasó por `sesionGuard`.
- **Quién protege qué:** `sesionGuard` en la ruta padre y `rolGuard` en cada ruta hija. El registro concreto de las rutas es de la SPEC 05.
- **Límites:** los guards controlan la interfaz. La autorización real es del gateway (que responde 403); el cliente no sustituye esa verificación.

## Plan de implementación

1. Crear `core/auth/rutas.ts` con `INICIO_POR_ROL` y `rutaRetornoSegura`. Pruebas en `rutas.spec.ts`: ruta interna válida, con parámetros y fragmento, `//otro.sitio`, `/\otro.sitio`, `https://otro.sitio`, `javascript:alert(1)`, texto sin barra inicial, vacío, `null`, `undefined`, `/`, `/login`, `/login?retorno=/x`, `/elegir-rol`, y que `INICIO_POR_ROL` tiene entrada para los seis roles. Verificación: `ng build` sin errores.
2. Crear `core/auth/auth.interceptor.ts` con `authInterceptor` y registrarlo con `provideHttpClient(withInterceptors([authInterceptor]))` en `app.config.ts`. Pruebas con `HttpTestingController`: agrega `Bearer` a una petición a `/api/...` con sesión; no lo agrega sin sesión; no lo agrega al login; no lo agrega a un URL fuera de `/api/` (por ejemplo `https://otro.sitio/api/x`); un 401 con sesión llama a `cerrarSesion('rechazada')` y propaga el error; un 401 del login no cierra nada; un 401 con un token distinto al de la sesión actual no cierra la sesión; 403, 404, 500 y error de red no tocan la sesión; dos 401 simultáneos dejan `motivoCierre()` en `'rechazada'` y no fallan.
3. Crear `core/auth/guards.ts` con `sesionGuard` y `rolGuard`. Pruebas con el enrutador de prueba: sin sesión redirige a `/login` con `retorno`; un retorno inseguro no se copia; con sesión sin rol activo redirige a `/elegir-rol` con `retorno`; con sesión y rol activo deja pasar; `rolGuard` deja pasar con el rol indicado, redirige a `/sin-permiso` con otro rol y sin rol activo, y acepta varios roles.
4. Crear `core/auth/redireccion-sesion.ts` y registrarlo con `provideAppInitializer` en `app.config.ts`. Pruebas con temporizadores y enrutador de prueba: cierre voluntario → `/login` sin `retorno`; `cerrarSesion('rechazada')` desde `/docente/algo` → `/login?retorno=/docente/algo`; vencimiento del token → igual con motivo `vencida`; ya en `/login` no vuelve a navegar; arrancar sin sesión no navega; iniciar sesión no navega. Verificación manual contra el backend (con una ruta provisional): borrar o alterar el token en `localStorage` y hacer una petición lleva a `/login`.

## Criterios de aceptación

- [X] `ng build` sin errores ni advertencias nuevas y `npm test` pasa todas las pruebas.
- [X] Toda petición a `/api/...` con sesión lleva `Authorization: Bearer <token>`; la petición de login y las peticiones fuera de `/api/` no lo llevan.
- [X] Un 401 de una petición con sesión cierra la sesión con motivo `rechazada` y lleva a `/login` con `retorno` hacia la página en que estaba.
- [X] Un 401 del login no cierra nada y el error llega a quien hizo la petición.
- [X] Un 403, un 404, un 500 y un error de red no cierran la sesión.
- [X] Al vencer el token con la aplicación abierta, la persona va a `/login` con `retorno` y `motivoCierre()` es `'vencida'`.
- [X] Un cierre voluntario lleva a `/login` sin `retorno` y sin motivo.
- [X] `sesionGuard` sin sesión lleva a `/login` con `retorno`; con sesión y sin rol activo lleva a `/elegir-rol` con `retorno`.
- [X] `rolGuard` redirige a `/sin-permiso` cuando el rol activo no está permitido.
- [X] `rutaRetornoSegura` rechaza direcciones externas, `//`, `javascript:` y `/login`, y acepta rutas internas.
- [X] Varios 401 a la vez no producen varias navegaciones ni errores.
- [X] Probado contra el backend real con un token alterado: la persona termina en `/login` y la aplicación no queda en un estado intermedio.

## Decisiones

- **Sí:** interceptor y guards funcionales (`HttpInterceptorFn`, `CanActivateFn`), como pide el `CLAUDE.md`.
- **Sí:** que el interceptor ignore el login. No hay sesión que cerrar y el 401 de un login fallido es un error de credenciales que la pantalla de login explica.
- **Sí:** que un 401 conserve la página actual como `retorno`, igual que `sesionGuard`. Tras reingresar se vuelve a donde se estaba; `rolGuard` protege si entra otra persona con otro rol.
- **Sí:** un solo lugar (`RedireccionSesion`) que navega al perder la sesión, y no navegación dentro del interceptor ni dentro de cada botón de cerrar sesión. Cubre los tres casos (vencida, rechazada y voluntaria) con el mismo código y mantiene `AuthService` sin `Router`.
- **Sí:** el interceptor cierra la sesión solo si el token de la petición es el de la sesión actual. Un 401 tardío de una sesión anterior no debe expulsar a quien acaba de reingresar.
- **Sí:** con sesión y sin rol activo, `sesionGuard` lleva a `/elegir-rol`, no a `/sin-permiso`: la persona solo tiene que elegir.
- **No:** el guard de `/login` para quien ya tiene sesión. Es parte de la pantalla de login (SPEC 03).
- **No:** enviar el token a URLs que no sean de la API. Evita filtrarlo a terceros.
- **No:** cerrar la sesión por un 403. La persona sigue autenticada, solo le falta permiso.
- **No:** reintentar ni renovar el token ante un 401. El backend no lo permite (SPEC 01).
- **Sí:** `rutaRetornoSegura` devuelve `string | null` y no lanza errores: una dirección rara se ignora, nunca rompe la navegación.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Un `retorno` manipulado lleva a un sitio externo (redirección abierta) | `rutaRetornoSegura` solo acepta rutas internas y se usa siempre antes de navegar; sus pruebas cubren los casos conocidos. |
| `/login`, `/elegir-rol` y `/sin-permiso` aún no existen cuando se implementa esta spec | Las pruebas usan un enrutador de prueba con rutas falsas; la prueba manual completa llega con las SPEC 03 a 06. |
| El gateway responde 401 también cuando el token es válido pero el servicio no lo reconoce | Se trata como sesión rechazada: la persona reingresa. Es el comportamiento esperado por el contrato. |
| Dos pestañas abiertas: cerrar sesión en una no afecta a la otra hasta su próximo 401 | Aceptado para esta versión; el 401 de la otra pestaña la lleva a `/login`. Sincronizar pestañas queda para otra spec. |
| El efecto de `RedireccionSesion` se dispara en el arranque y expulsa a quien tiene sesión restaurada | Solo reacciona a la transición `true` → `false`; una prueba cubre el arranque con y sin sesión. |

## Lo que **no** está en esta spec

- Pantalla de login y guard para quien ya tiene sesión (SPEC 03).
- `elegirRolGuard`, `cambiarRol` y la pantalla de selección de rol (SPEC 04).
- El `Shell`, las portadas y el registro de rutas (SPEC 05).
- Las páginas `/sin-permiso` y "no encontrado", y los mensajes de error (SPEC 06).
- Renovación de token, reintentos y sincronización entre pestañas.

Cada uno, si se aborda, va en su propia spec.

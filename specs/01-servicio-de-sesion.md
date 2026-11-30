# SPEC 01 — Servicio de sesión

> **Estado:** Implementado
> **Depende de:** ninguna (el proyecto base ya está creado)
> **Fecha:** 2026-11-16
> **Objetivo:** Un servicio central que inicia y cierra la sesión, guarda el token en `localStorage` y expone el rol activo, para que el resto de la aplicación consulte quién es el usuario y con qué rol actúa.

## Alcance

**Dentro:**

- Modelos de datos de la sesión y del token (`LoginRequest`, `LoginResponse`, `RolSesion`, `Sesion`).
- Decodificar el payload del JWT (base64url, con tildes y eñes) y leer `sub`, `usuario`, `exp` y `roles`.
- Guardar y leer la sesión en `localStorage` con claves versionadas, sin que un fallo del almacenamiento rompa la aplicación.
- `AuthService` con estado reactivo (signals): sesión, roles, rol activo, `personaRolActivo` y si hay sesión vigente.
- Iniciar sesión (`POST /api/identidad/auth/login`), elegir el rol activo, cerrar sesión y restaurar la sesión al arrancar la aplicación.
- Cierre automático de la sesión cuando el token vence.
- Registrar el motivo de un cierre no voluntario (`vencida` o `rechazada`) para que la pantalla de login pueda explicarlo.
- Un único lugar para la URL base del backend (`/api`, que el servidor de desarrollo reenvía al gateway; ver SPEC 03).
- Distinguir por qué falla un inicio de sesión que el backend aceptó: una cuenta sin roles activos y un token inválido son casos distintos.

**Fuera de alcance (para otras specs):**

- Interceptor que agrega `Authorization: Bearer` y manejo del 401 (SPEC 02).
- Guards por rol y redirecciones (SPEC 02).
- Pantalla de login (SPEC 03) y pantalla o menú de selección de rol (SPEC 04).
- Nombre y avatar de la persona (SPEC 07); este servicio no llama a `GET /personas/{id}`.
- Renovación de token: el backend no tiene `POST /auth/refresh`.
- Verificar la firma del token en el cliente (no es posible ni necesario).

## Modelo de datos

```ts
// core/auth/auth.models.ts
export type Rol =
  | 'ESTUDIANTE' | 'APODERADO' | 'DOCENTE'
  | 'INSPECTOR' | 'ADMINISTRATIVO' | 'DIRECTIVO';

export type MotivoCierre = 'vencida' | 'rechazada'; // sin motivo = cierre voluntario

export class ErrorSesion extends Error {
  constructor(readonly causa: 'sin-roles' | 'token-invalido') { super(causa); }
}

export interface LoginRequest { usuario: string; password: string; }

export interface LoginResponse {
  token: string; tipo: string; personaId: number; usuario: string; roles: string[];
}

export interface RolSesion { personaRolId: number; rol: Rol; }

export interface Sesion {
  token: string;
  personaId: number;      // claim `sub`
  usuario: string;        // claim `usuario`
  expiraEn: number;       // claim `exp`, en milisegundos
  roles: RolSesion[];     // claim `roles`, solo los roles conocidos
}
```

Claves de `localStorage` (versionadas): `sige:sesion:v1` guarda el token y `sige:rol-activo:v1` guarda el `personaRolId` del rol activo. Todo lo demás se deriva del token.

URL base: `src/app/core/config/entorno.ts` con `export const ENTORNO = { apiUrl: '/api' }`. En desarrollo, el servidor de `ng serve` reenvía `/api` al gateway (`http://localhost:8080`), con lo que no hace falta CORS.

Reglas del servicio:

- La **fuente de verdad de los roles es el JWT** (`roles: [{ personaRolId, rol }]`); la lista de nombres que devuelve el login se ignora.
- Un rol que no está entre los seis conocidos se descarta.
- Si el token trae el mismo rol más de una vez (el backend hoy lo permite), todas las entradas se conservan en `roles`; cuál se muestra al elegir es asunto de la SPEC 04. El rol activo se identifica siempre por `personaRolId`, nunca por el nombre del rol.
- Tras iniciar sesión, si el token trae **un solo rol**, queda como rol activo; si trae **varios**, el rol activo queda en `null` hasta que se llame a `elegirRol`.
- Al restaurar, el rol activo guardado solo vale si todavía está en los roles del token; si no, se descarta.
- Si el login responde bien pero la lista `roles` de la respuesta viene vacía (una persona sin roles activos), `iniciarSesion` falla con `ErrorSesion('sin-roles')` y no guarda nada. Si el token no se puede interpretar por otra causa, falla con `ErrorSesion('token-invalido')`.
- Un token con payload ilegible, sin `exp`, sin `sub` o sin ningún rol conocido **no es una sesión válida**: no se guarda ni se restaura, y no se lanza error hacia la aplicación.
- El token se considera vencido cuando `Date.now() >= expiraEn`.
- `cerrarSesion(motivo?)` guarda el motivo en la señal `motivoCierre` (queda `null` si el cierre es voluntario). Si ya no hay sesión, no hace nada y no pisa el motivo anterior. Iniciar sesión limpia el motivo.

## Plan de implementación

1. Crear `src/app/core/config/entorno.ts` y `src/app/core/auth/auth.models.ts` con los tipos de arriba. Verificación: `ng build` compila sin errores.
2. Crear `core/auth/jwt.ts` con `decodificarJwt(token): Sesion | null` (decodifica base64url con UTF-8, valida `sub`, `exp` y `roles`, filtra roles desconocidos). Pruebas unitarias en `jwt.spec.ts`: token válido, malformado, sin `roles`, sin `exp`, `usuario` con tilde y eñe, caracteres `-` y `_` del base64url.
3. Crear `core/auth/almacen-sesion.ts` con `leerToken`, `guardarToken`, `leerRolActivo`, `guardarRolActivo` y `borrarSesion`, todas dentro de `try/catch`. Pruebas en `almacen-sesion.spec.ts`, incluido el caso de `localStorage` que lanza error.
4. Crear `core/auth/auth.service.ts` (con `providedIn: 'root'`) con las señales `sesion`, `rolActivo`, `roles`, `personaRolActivo` (computed) y `estaAutenticado` (computed), la señal `motivoCierre`, y los métodos `restaurar`, `elegirRol(personaRolId)` y `cerrarSesion(motivo?)`. Pruebas en `auth.service.spec.ts`: rol único, varios roles, restaurar con token vigente, restaurar con token vencido, rol guardado que ya no existe, cerrar sesión con y sin motivo, cerrar dos veces sin pisar el motivo.
5. Agregar `iniciarSesion(usuario, password): Observable<void>` que hace el `POST`, decodifica el token de la respuesta, guarda y actualiza las señales. Registrar `provideHttpClient()` y `provideAppInitializer` con `restaurar()` en `app.config.ts`. Pruebas con `HttpTestingController`: login correcto de un rol, login de varios roles, cuenta sin roles (falla con `ErrorSesion('sin-roles')`), respuesta con token inválido (falla con `ErrorSesion('token-invalido')` y queda sin sesión), error HTTP (se propaga sin tocar el estado).
6. Agregar el cierre automático: al establecer una sesión, programar un `setTimeout` hasta `expiraEn` que llama a `cerrarSesion('vencida')`; se cancela al cerrar sesión. Si el tiempo restante supera el máximo de `setTimeout` (unos 24 días), se reprograma por tramos. Pruebas con temporizadores simulados.

## Criterios de aceptación

- [X] `ng build` termina sin errores ni advertencias nuevas.
- [X] `npm test` ejecuta las pruebas de `jwt`, `almacen-sesion` y `auth.service` y todas pasan.
- [X] Con un login válido de un solo rol, `rolActivo()` es ese rol sin ninguna acción adicional.
- [X] Con un login válido de dos o más roles, `rolActivo()` es `null` hasta llamar a `elegirRol`.
- [X] `elegirRol` con un `personaRolId` que no está en el token no cambia el rol activo.
- [X] `personaRolActivo()` devuelve el `personaRolId` numérico del rol activo, y `null` si no hay rol activo.
- [X] Recargar la aplicación con un token vigente restaura la sesión y el rol activo.
- [X] Un token vencido en el almacenamiento no se restaura y se borra.
- [X] Un token con payload corrupto no se restaura y no genera un error visible.
- [X] Un login correcto de una persona sin roles falla con `ErrorSesion('sin-roles')` y no deja sesión.
- [X] Un `usuario` con tilde o eñe se lee correctamente desde el token.
- [X] `cerrarSesion()` borra las dos claves de `localStorage` y deja `estaAutenticado()` en `false`.
- [X] Si `localStorage` lanza error, la aplicación arranca y el login funciona en memoria.
- [X] Al vencer el token con la aplicación abierta, la sesión se cierra sola y `motivoCierre()` queda en `'vencida'`.
- [X] `cerrarSesion('rechazada')` deja `motivoCierre()` en `'rechazada'`; `cerrarSesion()` sin motivo lo deja en `null`; una segunda llamada no lo pisa; iniciar sesión lo limpia.

## Decisiones

- **Sí:** `localStorage` para el token, con claves versionadas (`:v1`). La sesión sobrevive al cerrar el navegador y se puede migrar el formato más adelante.
- **No:** `sessionStorage`. Se perdería la sesión al cerrar la pestaña.
- **No:** cookie `HttpOnly`. Es la opción más segura, pero exige cambios en el backend; queda como mejora futura.
- **Sí:** signals de Angular para el estado. Es lo que pide el `CLAUDE.md` y evita `BehaviorSubject`.
- **Sí:** el JWT como fuente de verdad de los roles. El login solo trae nombres y no el `personaRolId`.
- **Sí:** `AuthService` no usa el `Router`. Navegar es responsabilidad de la pantalla de login y de los guards, así el servicio se prueba sin enrutador.
- **Sí:** `iniciarSesion` devuelve un `Observable<void>` y propaga el error HTTP sin interpretarlo; cada pantalla lo traduce a su mensaje.
- **Sí:** descartar roles desconocidos. Un rol nuevo del backend no debe romper el cliente.
- **No:** guardar el nombre o los datos de la persona en el almacenamiento. Cambian y se piden cuando hacen falta.
- **No:** verificar la firma del token en el cliente. El secreto vive solo en el backend.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Un script malicioso (XSS) podría leer el token de `localStorage` | Sin librerías de terceros innecesarias, sin `innerHTML` con datos del usuario, y a futuro una política CSP. La alternativa real es la cookie `HttpOnly` (requiere backend). |
| El reloj del equipo está desfasado y el cliente cree que el token sigue vigente | El interceptor de la SPEC 02 trata cualquier 401 como cierre de sesión. |
| El backend cambia el formato de `roles` en el token | La decodificación valida la forma y, si no calza, descarta la sesión en vez de fallar. |
| Un navegador bloquea el almacenamiento (modo privado) | Todas las lecturas y escrituras van en `try/catch`; la sesión vive en memoria. |

## Lo que **no** está en esta spec

- Interceptor, guards y manejo del 401 (SPEC 02).
- Pantalla de login y pantalla de selección de rol (SPEC 03 y SPEC 04).
- Nombre, avatar y datos de la persona (SPEC 07).
- Renovación de token y tiempo de inactividad.
- Cookie `HttpOnly` y cambios de seguridad en el backend.

Cada uno, si se aborda, va en su propia spec.
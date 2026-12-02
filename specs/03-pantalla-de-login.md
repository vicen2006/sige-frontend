# SPEC 03 — Pantalla de login

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-11-16
> **Objetivo:** Una pantalla pública donde la persona ingresa su usuario y contraseña y, según sus roles, entra a su inicio o pasa a elegir con cuál rol trabajar.

## Alcance

**Dentro:**

- Ruta `/login` (carga diferida, protegida por `invitadoGuard`) y la raíz `/` redirigiendo a `/login`.
- Formulario reactivo tipado con **Usuario** y **Contraseña** (con botón para mostrarla u ocultarla) y el botón **Ingresar**.
- Estados: enviando, error de credenciales, sin conexión, cuenta sin rol, error inesperado y aviso por sesión terminada.
- Qué pasa después de ingresar: un rol → su inicio (o la ruta de retorno); varios roles → `/elegir-rol`.
- Marca: lockup de SIGE, nombre del colegio ficticio (con la indicación "demo"), tipografías y colores del kit.
- Proxy del servidor de desarrollo para llamar al backend sin CORS.
- Título de la pestaña: "Ingresar · SIGE Escolar".

**Fuera de alcance (para otras specs):**

- Recuperar o cambiar la contraseña (el backend no tiene esos endpoints).
- "Recordarme" (la sesión ya persiste en `localStorage`, SPEC 01).
- La pantalla de selección de rol y el cambio de rol (SPEC 04).
- La portada de cada rol, la cabecera y los menús (SPEC 05).
- Bloqueo por intentos fallidos o CAPTCHA (el backend no los tiene).
- Configuración de CORS en el gateway para producción.

## Modelo de datos

```ts
// features/auth/login/login.ts
type ErrorLogin = 'credenciales' | 'red' | 'sin-roles' | 'otro';

// core/auth/errores-login.ts
traducirErrorLogin(error: unknown): ErrorLogin
```

Cómo se traduce cada fallo (confirmado en `ms-identidad-acceso`: unas credenciales malas responden **401** con `{ status, error, mensaje: "Usuario o contraseña incorrectos" }`, y el backend no distingue entre usuario inexistente y contraseña incorrecta):

| Qué llega | `ErrorLogin` |
| --- | --- |
| HTTP 401 | `credenciales` |
| HTTP 0 (sin respuesta: servidor caído o sin red) | `red` |
| `ErrorSesion('sin-roles')` | `sin-roles` |
| Cualquier otro (500, `ErrorSesion('token-invalido')`, 502, 504…) | `otro` |

Textos (español de Chile, tuteando; la pantalla usa los suyos, no el `mensaje` del backend):

- `credenciales`: "Usuario o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo."
- `red`: "No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo."
- `sin-roles`: "Tu cuenta aún no tiene un rol asignado. Pídele a la secretaría del colegio que lo active."
- `otro`: "Algo salió mal de nuestro lado. Inténtalo de nuevo en un momento."
- Aviso `?motivo=vencida`: "Tu sesión terminó por tiempo. Vuelve a ingresar."
- Aviso `?motivo=rechazada`: "Tu sesión ya no es válida. Vuelve a ingresar."
- Validaciones: "Escribe tu usuario" y "Escribe tu contraseña".

Reglas de la pantalla:

- Las validaciones se muestran **al intentar enviar**, no mientras se escribe. El usuario se recorta (sin espacios al inicio y al final); la contraseña **no** se recorta.
- Mientras se envía: el botón dice "Ingresando…", queda deshabilitado y los campos pasan a solo lectura; no se puede enviar dos veces.
- Tras un error: se conserva el usuario, se vacía la contraseña y el foco va al campo de contraseña. El mensaje aparece sobre el formulario con el icono `circle-alert` y el rojo de alerta, en una región `role="alert"`.
- Un `?motivo=` distinto de `vencida` o `rechazada` se ignora. Los avisos por motivo usan el icono `info` y **no** el rojo de alerta.
- Después de ingresar bien:
  - **Un rol:** va a la ruta `retorno` si es segura (`rutaRetornoSegura`, SPEC 02); si no, al inicio del rol (`INICIO_POR_ROL`).
  - **Varios roles:** va a `/elegir-rol`, conservando el parámetro `retorno` si existe.
- No se revela si el usuario existe: el mensaje de credenciales es el mismo en ambos casos.

## Plan de implementación

1. Crear `proxy.conf.json` en la raíz (`/api` → `http://localhost:8080`, con `changeOrigin`) y referenciarlo en `angular.json` (opción `proxyConfig` de `serve`). Verificación manual: con el backend arriba, `ng serve` y una petición `POST` a `http://localhost:4200/api/identidad/auth/login` con credenciales falsas devuelve 401 con el cuerpo JSON del backend.
2. Crear `core/auth/errores-login.ts` con `traducirErrorLogin` y los textos. Pruebas en `errores-login.spec.ts`: 401, estado 0, 500, 502, `ErrorSesion('sin-roles')`, `ErrorSesion('token-invalido')` y un error que no es HTTP.
3. Crear el componente `features/auth/login/` (`login.ts`, `login.html`, `login.css`) con el formulario reactivo, la validación al enviar, el estado `enviando` y el cambio de visibilidad de la contraseña, sin estilo final (solo estructura y los tokens existentes). Pruebas de componente: enviar vacío muestra los dos errores y no llama al servicio; un envío válido llama a `iniciarSesion` con el usuario recortado; durante el envío el botón está deshabilitado; con error de credenciales se conserva el usuario y se vacía la contraseña; `?motivo=vencida` muestra su aviso y un motivo desconocido no muestra nada.
4. Agregar la navegación tras ingresar en `login.ts`: un rol → `retorno` seguro o inicio del rol; varios → `/elegir-rol` conservando `retorno`. Pruebas con `RouterTestingHarness`: un rol sin `retorno`, un rol con `retorno` válido, un rol con `retorno` externo (se ignora), varios roles con y sin `retorno`.
5. Registrar las rutas en `app.routes.ts`: `''` redirige a `/login`; `login` con `invitadoGuard`, `loadComponent` y título de página. Verificación: `/` lleva a `/login`; con sesión y rol activo, `/login` lleva al inicio del rol.
6. Aplicar el diseño del brief a `login.html` y `login.css`: lockup, tipografías Fraunces y Atkinson, tarjeta blanca con borde de 1 px y radio de 8 px, botón primario en azul tinta, foco visible, ancho máximo de 400 px, una columna en móvil y la marca "Colegio Santa Marta · demo" al pie. Verificación: captura a 375 px y a escritorio, y recorrido completo con teclado. Diseñar con la skill `/impeccable` en modo Operate (aplicación interna, no landing) para evitar el aspecto genérico, y revisar con `/impeccable critique` y `/impeccable audit`. Si la skill propone otra tipografía, otra paleta o más decoración, se ignora: mandan `docs/diseno-brief.md` y el kit de marca. No crear `PRODUCT.md` ni `DESIGN.md`.

## Criterios de aceptación

- [X] `ng build` sin errores ni advertencias nuevas y `npm test` pasa todas las pruebas.
- [X] Probado contra el backend real: una persona con **un rol** ingresa y llega al inicio de ese rol.
- [X] Probado contra el backend real: una persona con **varios roles** llega a `/elegir-rol`.
- [X] Probado contra el backend real: una persona **sin roles activos** ve el mensaje de cuenta sin rol y no queda con sesión.
- [X] Una contraseña incorrecta muestra el mensaje de credenciales, conserva el usuario y vacía la contraseña.
- [X] Con el backend apagado se muestra el mensaje de "No pudimos conectarnos".
- [X] Enviar el formulario vacío muestra "Escribe tu usuario" y "Escribe tu contraseña".
- [x] Mientras se envía, el botón está deshabilitado y no se puede enviar de nuevo.
- [x] Enter envía el formulario desde cualquiera de los dos campos.
- [X] El botón de mostrar contraseña la revela y la oculta, y anuncia su estado (`aria-pressed`).
- [x] `/login?motivo=vencida` y `?motivo=rechazada` muestran su aviso; otro valor no muestra nada.
- [x] `/login?retorno=https://sitio.com` no lleva a ningún sitio externo tras ingresar.
- [X] Con sesión y rol activo, abrir `/login` lleva al inicio del rol.
- [X] El navegador ofrece guardar y autocompletar las credenciales (`autocomplete="username"` y `"current-password"`).
- [X] A 375 px de ancho no hay desplazamiento horizontal y los controles miden al menos 44 px de alto.
- [x] `/impeccable critique` y `/impeccable audit` ejecutados, y sus hallazgos que no contradicen el brief, corregidos.

## Decisiones

- **Sí:** proxy del servidor de desarrollo para llamar al backend. El gateway aún no tiene CORS (lo revisé: no hay configuración en `gateway/src`); así el frontend avanza sin tocar el backend. El CORS real queda para producción.
- **No:** habilitar CORS en el gateway en esta spec. Es un cambio de backend y va en su propia spec.
- **Sí:** mensajes propios de la pantalla, no el `mensaje` del backend. Así el tono es uniforme y no depende de lo que el backend decida escribir.
- **Sí:** validar al enviar, no mientras se escribe. Evita errores rojos antes de que la persona termine.
- **No:** recortar la contraseña. Un espacio puede ser parte de ella.
- **Sí:** vaciar la contraseña tras un error y dejar el usuario.
- **Sí:** los avisos por sesión terminada son informativos (icono `info`); el rojo queda solo para errores.
- **No:** "recordarme" ni recuperar contraseña. La sesión ya persiste y el backend no tiene recuperación.
- **Sí:** el nombre "Colegio Santa Marta" con la marca "demo" visible, para dejar claro que es un cliente ficticio.
- **Sí:** Impeccable en modo Operate para que el login no quede genérico, siempre subordinado al brief y al kit de marca (regla 8 del `CLAUDE.md`).
- **Sí:** el diseño visual va en el último paso, con la lógica ya probada. Así el aspecto se revisa sobre algo que funciona.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El proxy solo existe en desarrollo; en producción `/api` no llegaría al gateway | Antes de publicar, definir el mismo origen (un proxy inverso) o habilitar CORS en el gateway. Queda anotado como pendiente de backend. |
| La matriz de roles del gateway nunca se probó de punta a punta | El primer login real es la prueba; la SPEC 02 ya trata cualquier 401 como cierre de sesión. |
| Personas recién creadas sin rol asignado son un caso real y común | Tiene su propio mensaje y su criterio de aceptación probado contra el backend real. |
| El backend no limita los intentos fallidos de ingreso | Fuera de alcance del frontend; se anota como mejora de seguridad del backend. |
| Un `retorno` o `motivo` manipulado en la dirección | `retorno` pasa por `rutaRetornoSegura` y `motivo` solo acepta dos valores. |

## Lo que **no** está en esta spec

- Recuperación o cambio de contraseña.
- Pantalla de selección de rol y cambio de rol (SPEC 04).
- Portadas por rol, cabecera y menús (SPEC 05).
- Bloqueo por intentos o CAPTCHA.
- CORS en el gateway y la configuración de producción.

Cada uno, si se aborda, va en su propia spec.

# Spec: Inicio de sesión y selección de rol

**Rol(es):** todos (pantalla pública)
**Ruta:** `/login` y `/elegir-rol`
**Objetivo:** que la persona entre con su usuario y contraseña y quede con un rol activo, para usar el sistema según ese rol.

## Qué ve y qué puede hacer
- **`/login`:** pantalla de ingreso, con el logo de SIGE y el nombre del colegio. Tiene dos campos, **Usuario** y **Contraseña**, y el botón **Ingresar**.
  - El campo de contraseña tiene un botón para mostrarla u ocultarla, con los iconos `eye` y `eye-off`.
  - Enter envía el formulario.
- **Si la persona tiene un solo rol:** entra directo a su inicio.
- **Si tiene varios roles:** pasa a `/elegir-rol` y escoge con cuál trabajar. Cada opción es una tarjeta con el nombre del rol en español ("Docente", "Apoderado"…).
- **Cambio de rol:** desde el menú de la cabecera, sin volver a iniciar sesión ni pasar por `/elegir-rol`. `/elegir-rol` solo aparece justo después de iniciar sesión, y se salta si hay un solo rol.
- **Cabecera de la aplicación (ya con sesión):** muestra el avatar con iniciales, el nombre y el rol activo. Si la persona tiene varios roles, un menú le permite **cambiar de rol** sin volver a iniciar sesión.
- **Cerrar sesión:** botón en el menú del avatar.
- **Inicio por rol (provisorio hasta tener sus pantallas):**
  - Directivo → `/directivo`
  - Administrativo → `/administrativo`
  - Docente → `/docente`
  - Inspector → `/inspector`
  - Apoderado → `/apoderado`
  - Estudiante → `/estudiante`
  - Cada una muestra por ahora una portada vacía con el rol activo.

## Endpoints (solo los del contrato, `docs/api-contrato.md`)
| Acción | Endpoint | Notas |
|---|---|---|
| Iniciar sesión | `POST /api/identidad/auth/login` | Body `{ usuario, password }`. Respuesta `{ token, tipo, personaId, usuario, roles: string[] }`. Pública. |
| Datos de la persona (nombre y apellidos para el avatar y la cabecera) | `GET /api/identidad/personas/{id}` | Cualquier usuario autenticado. Usa `personaId` de la respuesta del login. |

## Reglas de negocio que aplican
- El login devuelve solo los nombres de rol. El `personaRolId` se obtiene **decodificando el payload del JWT** (claim `roles: [{ personaRolId, rol }]`), sin verificar la firma en el cliente.
- Roles posibles: `ESTUDIANTE`, `APODERADO`, `DOCENTE`, `INSPECTOR`, `ADMINISTRATIVO`, `DIRECTIVO`.
- El rol activo decide el menú, las rutas permitidas y el `personaRolId` que viaja como actor en las peticiones.
- Un **401** en cualquier petición cierra la sesión y lleva a `/login`.
- Un **403** no cierra la sesión: se muestra "sin permiso".
- El token vence (`exp`): al vencer, se cierra la sesión.

## Estados
- **Cargando:** el botón **Ingresar** muestra "Ingresando…", queda deshabilitado y los campos no se pueden editar. Evita doble envío.
- **Vacío:** no aplica a `/login`. En `/elegir-rol`, si el token no trae ningún rol: "Tu cuenta aún no tiene un rol asignado. Pídele a la secretaría del colegio que lo active", con botón **Cerrar sesión**.
- **Error:**
  - Credenciales incorrectas: "Usuario o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo". No se dice cuál de los dos falló.
  - Sin conexión o el servidor no responde: "No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo".
  - El mensaje aparece sobre el formulario con el icono `circle-alert` y rojo de alerta; se conserva el usuario escrito y se vacía la contraseña.
- **Sin permiso (403):** en una ruta protegida, pantalla "No tienes permiso para ver esto", con botón **Volver al inicio**.
- **Validaciones del formulario:**
  - Usuario y contraseña obligatorios: "Escribe tu usuario" y "Escribe tu contraseña".
  - Se validan al intentar enviar, no mientras se escribe.
  - Sin reglas de formato de contraseña en el login.

## Diseño
- Referencia visual: kit de marca. Fondo papel, tarjeta blanca con borde de 1 px y radio de 8 px, sin sombra. Título en Fraunces, texto en Atkinson Hyperlegible Next, botón primario en azul tinta.
- Responsive: móvil primero, una columna centrada, con objetivos táctiles de 44 px o más. En escritorio la tarjeta se centra con un ancho máximo de unos 400 px.
- Accesibilidad: etiquetas visibles en los campos, foco visible, errores anunciados con `aria-live`, y el foco pasa al primer campo con error.
- Tono: cercano, tuteando, en español de Chile.

## Criterios de aceptación
- [ ] Un usuario válido con un solo rol entra y llega a la portada de su rol.
- [ ] Un usuario con varios roles ve `/elegir-rol` y, al elegir, queda con ese rol activo.
- [ ] El `personaRolId` activo se obtiene del JWT y queda disponible para el resto de la aplicación.
- [ ] Un interceptor agrega `Authorization: Bearer <token>` a todas las peticiones, salvo el login.
- [ ] Un 401 cierra la sesión y lleva a `/login`; un 403 muestra "sin permiso" sin cerrar la sesión.
- [ ] Un guard impide entrar a las rutas de un rol que la persona no tiene.
- [ ] El menú de la cabecera permite cambiar de rol y cerrar sesión.
- [ ] Al recargar la página o reabrir el navegador, la sesión se mantiene hasta que el token venza, y se recuerda el último rol activo.
- [ ] Todos los estados (cargando, error, sin rol, sin permiso) están implementados.
- [ ] Probado contra el backend real con un usuario de un solo rol y otro de varios roles.

## Decisiones técnicas
- **Dónde se guarda el token:** `localStorage`, de modo que la sesión sobrevive al cerrar el navegador y termina al vencer el token o al cerrar sesión. Se guardan el token y el rol activo; todo lo demás se deriva de ellos. Toda lectura y escritura va dentro de `try/catch`. Para producción real convendría una cookie `HttpOnly`, pero eso exige cambios en el backend.
- **Estado de sesión:** un servicio `AuthService` con signals (token, persona, roles, rol activo).
- **Decodificación del JWT:** una función propia que decodifica base64url, sin librería nueva.
- **URL del backend:** en un único lugar (`environment`), con `http://localhost:8080/api`.

## Pendientes de backend detectados
- **CORS en el gateway:** hay que permitir `http://localhost:4200`; sin eso el navegador bloquea el login.
- **Código de error del login con credenciales malas:** el contrato no dice si responde 401, 404 o 422. Hay que probarlo y anotarlo; la pantalla debe tratar cualquiera de los tres como "usuario o contraseña incorrectos".
- **Nombre para mostrar:** el login no trae nombres, así que se necesita la llamada extra a `GET /api/identidad/personas/{id}`.
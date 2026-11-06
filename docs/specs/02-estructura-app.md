# Spec: Estructura de la aplicación (layout, navegación por rol y piezas compartidas)

**Rol(es):** todos (con sesión iniciada)
**Ruta:** contenedor de todas las rutas protegidas; `/{rol}` como portada; `/sin-permiso` y `**` (no encontrado)
**Objetivo:** dar a toda pantalla un marco común (cabecera, menú, estados) y las piezas reutilizables, para que cada pantalla solo se ocupe de lo suyo.
**Viabilidad:** ✅ Lista para implementar (la resolución de `apoderadoId` y `estudianteId` depende de B1 y B2).

## Qué ve y qué puede hacer
- **Cabecera:** lockup SIGE a la izquierda, nombre del colegio, campana de notificaciones con contador (spec 03) y menú del avatar (nombre, rol activo, **Cambiar de rol** si tiene varios, **Cerrar sesión**).
- **Navegación:**
  - Escritorio: barra lateral fija con icono y texto, el ítem activo marcado con borde y texto (no solo color).
  - Móvil (Apoderado y Estudiante): barra inferior con un máximo de 5 ítems; el resto, en un menú "Más".
  - Docente, Inspector, Directivo y Administrativo en móvil: la barra lateral se vuelve un cajón (CDK overlay).
- **Menú por rol** (la ruta existe solo si el rol la puede usar):

| Rol | Ítems |
|---|---|
| Directivo | Inicio · Solicitudes de notas · Cierre académico · Auditoría · Anotaciones · Calendario · Comunicados · Mensajería (accesos) |
| Administrativo | Inicio · Personas y roles · Estructura académica · Matrículas · Calendario |
| Docente | Inicio · Evaluaciones · Anotaciones · Comunicados · Mensajería · Calendario |
| Inspector | Inicio · Anotaciones · Calendario · Mensajería (accesos) |
| Apoderado | Inicio · Notas · Anotaciones · Comunicados · Mensajes · Calendario |
| Estudiante | Inicio · Notas · Anotaciones · Mensajes (solo lectura) · Calendario |

- **Portada `/{rol}`:** vacía por ahora, con "Hola, {nombres}" y el rol activo. Es el punto de entrada de los siguientes paneles.
- **Páginas de sistema:** `/sin-permiso` ("No tienes permiso para ver esto", botón **Volver al inicio**) y no encontrado ("No encontramos esa página", botón **Ir al inicio**).

## Piezas compartidas (carpeta `shared/` y `core/`)
- **Servicios:** `ApiClient` (URL base única), `AuthService` (spec 01), `PerfilService` (resuelve `apoderadoId` o `estudianteId` del rol activo; B1 y B2), `PersonasService` (resuelve nombre desde `personaRolId`: `GET /persona-roles/{id}` y luego `GET /personas/{id}`, con caché en memoria).
- **Componentes:** `Avatar`, `EstadoCarga` (esqueleto), `EstadoVacio`, `EstadoError` (con **Reintentar**), `Insignia` (estado con icono y texto), `DialogoConfirmar` (CDK, nombra lo que se va a perder), `Aviso` (confirmaciones y errores breves, con `aria-live`), `Paginador`, `CampoFormulario` (etiqueta, ayuda, error).
- **Formateadores:** fecha `dd-mm-aaaa`; hora `HH:mm`; nota con **coma decimal y un decimal** (`5,8`); una nota **menor a 4,0** se muestra con rojo de alerta **y** el icono `triangle-alert` (nunca solo color).
- **Manejo de errores HTTP** (en un único lugar):

| Status | Qué ve la persona |
|---|---|
| 401 | Se cierra la sesión y va a `/login` con aviso "Tu sesión terminó. Vuelve a ingresar" |
| 403 | Pantalla o aviso "No tienes permiso para esto" (la sesión sigue) |
| 404 | "No encontramos lo que buscas" |
| 409, 422 | El `mensaje` del backend, tal cual |
| 400 | "Revisa los datos e inténtalo de nuevo" |
| 500 y sin red | "Algo salió mal de nuestro lado. Inténtalo de nuevo en un momento" (nunca se muestra "Exception" ni el código) |

## Reglas de negocio que aplican
- El `personaRolId` del rol activo es el actor de toda acción que lo pida en el body.
- Una persona con un rol que no figura en el menú de arriba (por ejemplo, un rol futuro) ve solo la portada.

## Estados
- **Cargando:** el contenido de cada pantalla usa esqueleto; la cabecera y el menú se muestran de inmediato.
- **Vacío:** cada pantalla define el suyo; el componente exige un texto y una acción sugerida.
- **Error:** `EstadoError` con el mensaje y **Reintentar**.
- **Sin permiso (403):** ver páginas de sistema.
- **Validaciones del formulario:** `CampoFormulario` muestra el error bajo el campo y lo enlaza con `aria-describedby`.

## Diseño
- Referencia visual: kit de marca y brief. Fondo papel, superficies blancas con borde de 1 px, radio de 4 px en controles y 8 px en tarjetas, sin sombra salvo menús y diálogos.
- Responsive: móvil primero para Apoderado y Estudiante; escritorio primero para el resto.
- Accesibilidad: enlace "Saltar al contenido", foco visible, navegación por teclado completa, cajón y diálogos con foco atrapado (CDK).

## Criterios de aceptación
- [ ] El menú de cada rol muestra exactamente los ítems de la tabla, y una ruta de otro rol redirige a `/sin-permiso`.
- [ ] Los seis menús funcionan en escritorio y los de Apoderado y Estudiante en móvil con barra inferior.
- [ ] El nombre y el avatar de la cabecera salen de `PersonasService` y quedan en caché.
- [ ] Los estados cargando, vacío, error y sin permiso existen como componentes y se usan en todas las pantallas.
- [ ] Las notas bajo 4,0 usan rojo de alerta, icono y coma decimal.
- [ ] Probado contra el backend real con un usuario de cada rol.

## Pendientes de backend detectados
- **B1 y B2:** resolver `apoderadoId` y `estudianteId` desde el `personaRolId` (hoy no existe forma de hacerlo).
- **B15:** CORS para `http://localhost:4200`.
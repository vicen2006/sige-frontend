# SPEC 04 — Selección y cambio de rol

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 03
> **Fecha:** 2026-11-17
> **Objetivo:** Que una persona con más de un rol elija con cuál trabajar al ingresar y pueda cambiarlo después sin volver a iniciar sesión.

## Alcance

**Dentro:**

- Ruta `/elegir-rol`, con su guard propio, que se muestra solo a quien tiene sesión y todavía no tiene rol activo.
- Componente reutilizable `SelectorRol`: una lista de opciones de rol (icono, nombre y una frase), que avisa cuál se eligió.
- Pantalla de selección, con saludo, el selector y la opción de cerrar sesión.
- Función `cambiarRol(personaRolId)` para cambiar de rol con la sesión iniciada (la usará el menú de la cabecera de la SPEC 05).
- Textos, iconos y orden de presentación de los seis roles, y la regla para mostrar un solo rol aunque el token lo traiga repetido.

**Fuera de alcance (para otras specs):**

- El menú de la cabecera con el cambio de rol y el avatar (SPEC 05); aquí solo se entrega la función y el selector que usará.
- El nombre completo y el avatar de la persona (SPEC 07); el saludo usa el `usuario` de la sesión.
- Recordar el último rol usado entre sesiones.
- Impedir en el backend que se asigne dos veces el mismo rol a una persona (ya resuelto: responde 409).
- Limpiar en la BD los roles duplicados que hayan quedado de antes de esa validación.
- Cambiar los permisos reales según el rol activo: el rol activo es un concepto de la interfaz (ver Riesgos).

## Modelo de datos

```ts
// core/auth/roles-ui.ts
export const ORDEN_ROLES: Rol[] =
  ['DIRECTIVO', 'ADMINISTRATIVO', 'DOCENTE', 'INSPECTOR', 'APODERADO', 'ESTUDIANTE'];

export interface InfoRol { titulo: string; descripcion: string; icono: string; }
export const INFO_ROL: Record<Rol, InfoRol> = { /* ver tabla */ };

export function rolesUnicos(roles: RolSesion[]): RolSesion[];
```

Textos e iconos (iconos del kit en `public/iconos-ui/`):

| Rol | Título | Frase | Icono |
| --- | --- | --- | --- |
| `DIRECTIVO` | Directivo | Aprueba solicitudes, cierra períodos y revisa la auditoría. | `sige-libro-clases` |
| `ADMINISTRATIVO` | Administrativo | Gestiona personas, matrículas y la estructura académica. | `clipboard-list` |
| `DOCENTE` | Docente | Evalúa, registra anotaciones y se comunica con los apoderados. | `notebook-pen` |
| `INSPECTOR` | Inspector | Supervisa las anotaciones y la convivencia escolar. | `sige-anotacion` |
| `APODERADO` | Apoderado | Revisa las notas, anotaciones y mensajes de tus estudiantes. | `sige-apoderado` |
| `ESTUDIANTE` | Estudiante | Revisa tus notas, anotaciones y mensajes. | `graduation-cap` |

Reglas:

- **`rolesUnicos`:** devuelve un solo rol por nombre (el de menor `personaRolId`, es decir, el asignado primero) y siempre en el orden de `ORDEN_ROLES`. Es una función pura.
- **`elegirRolGuard`** para `/elegir-rol`: sin sesión → `/login`; con sesión y rol activo → el inicio del rol activo; con sesión y sin rol activo → deja pasar.
- **Pantalla:** el título es "¿Con qué rol quieres entrar?" y el saludo "Hola, {usuario}". Cada opción es un botón: **un clic o una pulsación elige el rol**, sin botón "Continuar".
- **Después de elegir:** llama a `elegirRol(personaRolId)` y va a la ruta `retorno` si es segura (`rutaRetornoSegura`, SPEC 02); si no, al inicio del rol.
- **`cambiarRol(personaRolId)`:** llama a `elegirRol` y navega **siempre** al inicio del rol nuevo (la página actual puede no existir para ese rol). Si el rol elegido ya es el activo, no hace nada.
- **Defensa:** si la pantalla se abre con sesión pero sin ningún rol, cierra la sesión y lleva a `/login`.
- **Cerrar sesión:** el botón "Ingresar con otra cuenta" cierra la sesión de forma voluntaria (sin motivo).

## Plan de implementación

1. Crear `core/auth/roles-ui.ts` con `ORDEN_ROLES`, `INFO_ROL` y `rolesUnicos`. Pruebas en `roles-ui.spec.ts`: un solo rol, dos roles distintos en desorden (salen en el orden fijo), el mismo rol repetido (queda el de menor id), lista vacía, y que `INFO_ROL` tiene entrada para los seis roles.
2. Crear `core/auth/cambiar-rol.ts` con `cambiarRol(personaRolId)`. Pruebas con el enrutador de prueba: cambia el rol activo y navega al inicio del rol nuevo; elegir el rol ya activo no navega; un `personaRolId` que no está en la sesión no cambia nada y no navega.
3. Agregar `elegirRolGuard` a `core/auth/guards.ts`. Pruebas: sin sesión, con sesión y rol activo, con sesión sin rol activo.
4. Crear el componente `shared/selector-rol/` (presentacional): recibe la lista de roles y emite el `personaRolId` elegido; dibuja una lista de botones con icono, título y frase. Pruebas: un botón por rol y en el orden fijo, emite al hacer clic, se activa con Enter y con espacio, el mismo rol repetido se muestra una vez.
5. Crear la pantalla `features/auth/elegir-rol/` y registrar la ruta `/elegir-rol` con `elegirRolGuard` y título de pestaña "Elegir rol · SIGE Escolar". Pruebas: elegir un rol lo deja activo y navega al `retorno` seguro o al inicio; `retorno` externo se ignora; sin roles cierra la sesión y va a `/login`; "Ingresar con otra cuenta" cierra la sesión sin motivo.
6. Aplicar el diseño del brief a `selector-rol` y a la pantalla: tarjetas con borde de 1 px y radio de 8 px, tipografías del kit, foco visible, una columna en móvil y dos en escritorio cuando hay cuatro o más roles. Verificación: captura a 375 px y a escritorio con dos y con seis roles, y recorrido completo con teclado.

## Criterios de aceptación

- [X] `ng build` sin errores ni advertencias nuevas y `npm test` pasa todas las pruebas.
- [x] Probado contra el backend real: una persona con dos roles llega a `/elegir-rol`, elige uno y entra a su inicio.
- [X] Una persona con un solo rol nunca ve `/elegir-rol`.
- [X] Con rol activo, abrir `/elegir-rol` lleva al inicio de ese rol.
- [X] Sin sesión, abrir `/elegir-rol` lleva a `/login`.
- [X] Las opciones aparecen siempre en el orden Directivo, Administrativo, Docente, Inspector, Apoderado, Estudiante.
- [X] Si el token trae el mismo rol dos veces, se muestra una sola opción.
- [X] Un clic o Enter sobre una opción elige el rol sin pedir confirmación.
- [X] Después de elegir, se respeta un `retorno` seguro y se ignora uno externo.
- [X] `cambiarRol` cambia el rol activo, va al inicio del rol nuevo y no hace nada si el rol es el mismo.
- [X] Recargar la página después de elegir conserva el rol activo.
- [X] "Ingresar con otra cuenta" cierra la sesión y lleva a `/login` sin aviso de motivo.
- [X] Todas las opciones se pueden recorrer y activar solo con el teclado, con foco visible.
- [X] A 375 px de ancho no hay desplazamiento horizontal y cada opción mide al menos 44 px de alto.

## Decisiones

- **Sí:** elegir con un solo clic, sin botón "Continuar". Con pocas opciones, un paso menos y no hay un estado "elegido pero sin confirmar".
- **No:** un selector tipo lista desplegable o botones de opción. Las tarjetas con una frase explican mejor la diferencia entre roles.
- **Sí:** orden fijo de los roles. La pantalla se ve igual para todos y no depende del orden del token.
- **Sí:** mostrar una sola opción por rol cuando el token lo repite, y quedarse con el de menor `personaRolId`. Se asume que es el original y el que ya tiene historial. El backend ya rechaza los duplicados nuevos (409); el filtro se mantiene como defensa para datos anteriores a esa validación y para dos asignaciones simultáneas, que el backend no bloquea a nivel de BD.
- **Sí:** `cambiarRol` navega siempre al inicio del rol nuevo, porque la ruta actual podría no existir para ese rol.
- **No:** recordar el último rol usado entre sesiones. El servicio de sesión borra todo al cerrar sesión, y para esta versión no vale la complejidad.
- **Sí:** el saludo usa el `usuario` de la sesión, para no depender de una llamada al backend en una pantalla de paso.
- **Sí:** el rol activo se identifica por `personaRolId`, no por el nombre del rol.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Una persona puede tener el mismo rol activo dos veces: filas creadas antes de que `asignarRol` validara duplicados (hoy responde 409), o dos asignaciones simultáneas, porque la validación está en el servicio y no hay restricción única en la BD | La interfaz muestra una sola opción. Los datos antiguos se limpian desactivando el rol sobrante; la restricción en la BD se anota como pendiente del backend. |
| El rol activo es solo un concepto de la interfaz: el token trae todos los roles y el gateway autoriza con todos | Documentado. La interfaz limita lo que se muestra, pero no sustituye la autorización del gateway. Si hiciera falta aislar los permisos por rol, el backend debería recibir el rol activo. |
| Cambiar de rol mientras se edita un formulario pierde lo escrito | El cambio solo se hace desde el menú; las pantallas con formularios largos avisarán de cambios sin guardar (SPEC de estados compartidos). |
| Un rol nuevo del backend que la interfaz no conoce | Se descarta al leer el token (SPEC 01), por lo que no aparece en la lista. |

## Lo que **no** está en esta spec

- El menú de la cabecera, el avatar y los menús por rol (SPEC 05).
- El nombre completo de la persona (SPEC 07).
- Recordar el último rol usado.
- La restricción única en la BD contra roles duplicados y la limpieza de los datos antiguos.
- Aislar los permisos del API por rol activo.

Cada uno, si se aborda, va en su propia spec.
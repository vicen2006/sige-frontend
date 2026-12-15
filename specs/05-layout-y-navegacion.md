# SPEC 05 — Estructura de la aplicación

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 04
> **Fecha:** 2026-11-17
> **Objetivo:** El marco que envuelve todas las pantallas con sesión: cabecera con el menú de usuario, navegación según el rol activo y una portada vacía para cada rol.

## Alcance

**Dentro:**

- Componente `Shell` que envuelve las rutas con sesión: cabecera, navegación y zona de contenido.
- Cabecera: marca de SIGE, nombre del colegio y menú de usuario (usuario, rol activo, cambiar de rol, cerrar sesión).
- Navegación por rol: barra lateral izquierda en escritorio; barra inferior en el celular para Apoderado y Estudiante; cajón lateral en el celular y la tablet para los demás roles.
- Datos del menú por rol (`MENU_POR_ROL`) con solo el ítem **Inicio** por ahora, y el mecanismo para que cada spec de funcionalidad agregue el suyo.
- Portada vacía de cada rol (`/directivo`, `/administrativo`, `/docente`, `/inspector`, `/apoderado`, `/estudiante`), cada una protegida con `rolGuard`.
- Accesibilidad del marco: enlace "Saltar al contenido", foco al cambiar de página, ítem activo marcado por más que el color.

**Fuera de alcance (para otras specs):**

- Las páginas `/sin-permiso` y "no encontrado", y los componentes de estado compartidos (SPEC 06).
- Nombre completo y avatar con iniciales de la persona (SPEC 07); aquí la cabecera muestra el `usuario` y un icono genérico.
- La campana de notificaciones (llegará con su propia spec).
- Los ítems del menú de cada funcionalidad: cada spec agrega el suyo en su plan.
- Buscador global, migas de pan, modo oscuro y cambio de idioma.

## Modelo de datos

```ts
// core/layout/menu-por-rol.ts
export interface ItemMenu { etiqueta: string; ruta: string; icono: string; }

export const MENU_POR_ROL: Record<Rol, ItemMenu[]> = {
  DIRECTIVO: [{ etiqueta: 'Inicio', ruta: INICIO_POR_ROL.DIRECTIVO, icono: 'house' }],
  // ... el mismo ítem 'Inicio' para los otros cinco roles
};

export function partirMenuMovil(items: ItemMenu[], maximo = 5):
  { visibles: ItemMenu[]; enMas: ItemMenu[] };
```

Menú objetivo (referencia para las specs de funcionalidad; **hoy solo existe Inicio**):

| Rol | Ítems a futuro |
| --- | --- |
| Directivo | Inicio · Solicitudes de notas · Cierre académico · Auditoría · Anotaciones · Calendario · Comunicados · Mensajería (accesos) |
| Administrativo | Inicio · Personas y roles · Estructura académica · Matrículas · Calendario |
| Docente | Inicio · Evaluaciones · Anotaciones · Comunicados · Mensajería · Calendario |
| Inspector | Inicio · Anotaciones · Calendario · Mensajería (accesos) |
| Apoderado | Inicio · Notas · Anotaciones · Comunicados · Mensajes · Calendario |
| Estudiante | Inicio · Notas · Anotaciones · Mensajes (solo lectura) · Calendario |

Reglas:

- **Punto de quiebre:** 1024 px. Desde ese ancho es "escritorio" (barra lateral fija de 240 px). Debajo es "móvil o tablet".
- **Navegación según rol y ancho:**
  - Escritorio, cualquier rol: barra lateral izquierda.
  - Menos de 1024 px y rol `APODERADO` o `ESTUDIANTE`: barra inferior con un máximo de 5 destinos; si hay más, los 4 primeros y un botón **Más** que abre un panel con el resto.
  - Menos de 1024 px y otro rol: botón de menú en la cabecera que abre un cajón lateral.
- **Ítem activo:** se marca con `aria-current="page"`, un borde y mayor peso del texto, no solo con color.
- **Menú de usuario** (menú accesible de `@angular/cdk/menu`): muestra el `usuario` y el rol activo; **Cambiar de rol** aparece solo si la persona tiene más de un rol (según `rolesUnicos`, SPEC 04) y ofrece los otros roles; **Cerrar sesión** cierra la sesión de forma voluntaria.
- **Cambiar de rol:** usa `cambiarRol(personaRolId)` (SPEC 04) y, por tanto, va al inicio del rol nuevo.
- **Usuario largo:** se recorta con puntos suspensivos y se ve completo en el atributo `title`.
- **Zona de contenido:** un `<main id="contenido" tabindex="-1">`. Al terminar cada navegación, el foco pasa a `main` y se actualiza el título de la pestaña.
- **Portada de cada rol:** título "Hola, {usuario}" y el texto "Tu panel de {rol} se está preparando." Título de pestaña "Inicio · SIGE Escolar".
- **Rutas:** el `Shell` es la ruta padre (con `sesionGuard`) y cada portada es una ruta hija con `rolGuard` de su rol. La ruta raíz sigue redirigiendo a `/login` (SPEC 03).

## Plan de implementación

1. Crear `core/layout/menu-por-rol.ts` con `ItemMenu`, `MENU_POR_ROL` (solo **Inicio**) y `partirMenuMovil`. Pruebas en `menu-por-rol.spec.ts`: cada rol tiene su ítem Inicio apuntando a `INICIO_POR_ROL`; con 3 ítems todos son visibles y `enMas` está vacío; con 7 ítems quedan 4 visibles y 3 en `enMas`; con exactamente 5 no se parte.
2. Crear el esqueleto de `core/layout/shell/` (`shell.ts`, `shell.html`, `shell.css`) con cabecera, navegación y `main`, sin estilo final, y un servicio `core/layout/pantalla.ts` que expone la señal `esEscritorio` con `BreakpointObserver` (se puede reemplazar en las pruebas). Pruebas: la navegación muestra los ítems del rol activo, `main` tiene `id="contenido"`, existe el enlace "Saltar al contenido", y el ítem de la ruta actual lleva `aria-current="page"`.
3. Agregar el menú de usuario a la cabecera con `@angular/cdk/menu`. Pruebas: muestra el `usuario` y el rol activo; sin varios roles no aparece "Cambiar de rol"; con varios, elegir otro llama a `cambiarRol`; "Cerrar sesión" llama a `cerrarSesion()` sin motivo.
4. Agregar la navegación móvil: barra inferior para `APODERADO` y `ESTUDIANTE`, y cajón lateral (con foco atrapado, cierre con Escape) para los demás roles; el botón **Más** cuando `partirMenuMovil` deja ítems. Pruebas por rol y por valor de `esEscritorio`.
5. Crear el componente `features/inicio/portada-rol/` y registrar en `app.routes.ts` el `Shell` con las seis portadas como rutas hijas, cada una con `rolGuard` y título. Pruebas con el enrutador de prueba: cada rol entra a su portada; un rol distinto es redirigido a `/sin-permiso`; el foco pasa a `main` al navegar. Verificación manual: ingresar con un usuario de cada rol.
6. Aplicar el diseño del brief a `shell` y a la portada: barra lateral y cabecera sobre blanco con borde de 1 px, tipografías del kit, foco visible, ancho de la barra lateral de 240 px, barra inferior con objetivos táctiles de 44 px o más y ancho de contenido cómodo de lectura. Verificación: capturas a 375, 768 y 1280 px con un Directivo y con un Apoderado, y recorrido completo con teclado.

## Criterios de aceptación

- [X] `ng build` sin errores ni advertencias nuevas y `npm test` pasa todas las pruebas.
- [X] Probado contra el backend real con un usuario de cada rol: cada uno llega a su portada y solo a la suya.
- [X] En escritorio (1280 px) todos los roles ven la barra lateral izquierda con su ítem **Inicio**.
- [X] A 375 px, Apoderado y Estudiante ven la barra inferior; los demás roles ven el botón de menú que abre el cajón.
- [X] Con más de 5 ítems, la barra inferior muestra 4 y un botón **Más** con el resto (verificado con la prueba de `partirMenuMovil`).
- [X] El menú de usuario muestra el usuario y el rol activo.
- [X] **Cambiar de rol** solo aparece con más de un rol y lleva al inicio del rol elegido.
- [x] **Cerrar sesión** lleva a `/login` sin aviso de motivo.
- [X] El ítem activo se distingue por borde y peso del texto, no solo por color.
- [X] El enlace "Saltar al contenido" es el primer elemento que recibe el foco y lleva a `main`.
- [X] Después de cada navegación, el foco queda en `main` y cambia el título de la pestaña.
- [X] El cajón y el panel **Más** se cierran con Escape y devuelven el foco a su botón.
- [X] Toda la cabecera, la navegación y el menú de usuario se pueden usar solo con el teclado.
- [X] A 375 px no hay desplazamiento horizontal y los destinos táctiles miden al menos 44 px.

## Decisiones

- **Sí:** barra lateral izquierda en escritorio, que es el estándar en sistemas de gestión.
- **Sí:** barra inferior solo para Apoderado y Estudiante en celular, porque se usa con el pulgar y tendrán pocos destinos.
- **Sí:** cajón lateral en celular y tablet para los demás roles, que tienen más ítems y usan el sistema sobre todo en computador.
- **Sí:** el menú crece spec a spec. Cada funcionalidad agrega su ítem; así nunca hay un enlace a una pantalla que no existe.
- **No:** mostrar todo el menú objetivo desde ya. Habría enlaces rotos.
- **Sí:** `@angular/cdk/menu` para el menú de usuario. Trae teclado y foco resueltos, y no usamos Angular Material.
- **Sí:** un único `Shell` padre con `sesionGuard`, y un `rolGuard` por portada.
- **Sí:** el foco pasa a `main` en cada navegación. Es lo que espera un lector de pantalla en una aplicación de una sola página.
- **No:** campana de notificaciones en esta spec; no existe aún el servicio que la alimenta.
- **No:** nombre completo ni avatar con iniciales; llegan con la SPEC 07.
- **Sí:** el punto de quiebre en 1024 px, para que las tablets en vertical usen el diseño de celular.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `rolGuard` redirige a `/sin-permiso`, que se crea en la SPEC 06 | Las pruebas verifican la redirección con el enrutador de prueba; para la prueba manual completa, implementar la SPEC 06 junto con esta o inmediatamente después. |
| La barra inferior no escala si el rol llega a tener muchos ítems | `partirMenuMovil` limita a 5 destinos y agrupa el resto en **Más**. |
| Cambiar de rol con un formulario a medias pierde lo escrito | El cambio lleva al inicio; las pantallas con formularios largos avisarán de cambios sin guardar. |
| El menú del CDK exige estilos y atributos accesibles | Los criterios de aceptación piden el recorrido completo con teclado. |
| Los `usuario` muy largos rompen la cabecera | Se recortan con puntos suspensivos y el valor completo queda en `title`. |

## Lo que **no** está en esta spec

- Páginas `/sin-permiso` y "no encontrado", y los estados compartidos (SPEC 06).
- Nombre completo y avatar de la persona (SPEC 07).
- Campana de notificaciones y su contador.
- Los ítems de menú de cada funcionalidad.
- Buscador, migas de pan y modo oscuro.

Cada uno, si se aborda, va en su propia spec.
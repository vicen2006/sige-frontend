# SPEC 07 — Nombres de personas y avatar

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 05
> **Fecha:** 2026-11-17
> **Objetivo:** Mostrar a cada persona por su nombre y su avatar de iniciales, resolviendo los nombres desde los ids que entrega el backend, y usarlo en la cabecera.

## Alcance

**Dentro:**

- `PersonasService`: resuelve el nombre de una persona a partir de un `personaId`, un `personaRolId` o un `estudianteId`, con caché en memoria.
- Componente `Avatar` (iniciales sobre un color estable), usando las reglas del kit de marca que ya están en `shared/avatar.ts`.
- Componente `PersonaNombre`: muestra avatar y nombre de una persona a partir de cualquiera de los tres ids, con sus estados de carga y de falla.
- La cabecera (SPEC 05) pasa a mostrar el avatar y el nombre completo de la persona de la sesión.

**Fuera de alcance (para otras specs):**

- Un endpoint del backend que entregue varios nombres en una sola llamada.
- Buscar personas por nombre o RUT.
- Fotos de perfil (nunca: son menores de edad), editar el perfil y la ficha de una persona.
- Avatares distintos según el rol.

## Modelo de datos

```ts
// core/personas/personas.models.ts
export interface NombrePersona {
  personaId: number;
  nombres: string;
  apellidos: string;
  nombreCompleto: string;   // "María José de la Fuente Rojas"
  nombreLista: string;      // "de la Fuente Rojas, María José" (para tablas y orden)
}

export function crearNombrePersona(p: { id: number; nombres: string; apellidos: string }): NombrePersona;
```

Cadena de resolución (confirmada en el contrato, `docs/api-contrato.md`):

| Se tiene | Llamadas | Resultado |
| --- | --- | --- |
| `personaId` | `GET /identidad/personas/{id}` | 1 llamada |
| `personaRolId` | `GET /identidad/persona-roles/{id}` → `personaId` → `GET /identidad/personas/{id}` | 2 llamadas |
| `estudianteId` | `GET /estudiantes/estudiantes/{id}` → `personaRolId` → las dos anteriores | 3 llamadas |

Reglas del servicio:

- **Solo se conservan los nombres.** `GET /personas/{id}` también devuelve RUT, fecha de nacimiento, correo y teléfono; esos campos se descartan al instante y nunca se guardan en la caché ni se muestran.
- **Caché en memoria** (no en `localStorage`), por cada tipo de id. Se guarda la petición en curso, de modo que pedir el mismo id muchas veces a la vez hace **una sola** llamada.
- **Las fallas no se guardan en la caché**: un reintento vuelve a pedir el dato.
- **La caché se vacía al cerrar la sesión**, para que ningún dato de una persona quede disponible para la siguiente que use el equipo.
- `nombreCompleto` es "Nombres Apellidos" y `nombreLista` es "Apellidos, Nombres".

Reglas de los componentes:

- **`Avatar`:** entradas `personaId`, `nombres`, `apellidos` y `tamano` (`'sm' | 'md' | 'lg'`, por defecto `'md'`, de 24, 32 y 40 px). Dibuja un círculo con las iniciales (`iniciales`) y el color derivado del `personaId` (`colorAvatar`), con el texto `#FDFAF3`. Por defecto es **decorativo** (`aria-hidden`), porque casi siempre va junto al nombre; con la entrada `conEtiqueta` se expone como imagen con el nombre completo.
- **`PersonaNombre`:** una sola entrada de id a la vez (`personaId`, `personaRolId` o `estudianteId`) y la entrada opcional `conAvatar` (por defecto `true`). Estados: **cargando** (esqueleto del ancho de un nombre), **listo** (avatar y nombre) y **falla** (el texto "Persona sin nombre" con el motivo en `title`). Si cambia el id, vuelve a resolver.
- El color del avatar depende **siempre del `personaId`**, así que una persona con varios roles se ve igual en todas partes.

## Plan de implementación

1. Crear `core/personas/personas.models.ts` con `NombrePersona` y `crearNombrePersona`. Pruebas: arma `nombreCompleto` y `nombreLista`; el resultado no contiene RUT, correo, teléfono ni fecha de nacimiento aunque la entrada los traiga; apellidos con partículas ("de la Fuente Rojas").
2. Crear `core/personas/personas.service.ts` con `porPersonaId`, `porPersonaRolId` y `porEstudianteId`. Pruebas con `HttpTestingController`: cada cadena hace el número de llamadas de la tabla; pedir el mismo id cinco veces a la vez hace una sola llamada; el segundo pedido posterior no llama; una falla no se guarda y el reintento sí llama; cerrar sesión vacía la caché; lo guardado no incluye datos sensibles.
3. Crear `shared/avatar/` usando `shared/avatar.ts`. Pruebas (incluidas las de `avatar.ts`, que hoy no tiene): "María José" + "de la Fuente" da "MF"; se omiten las partículas; nombres vacíos dan "?"; el mismo `personaId` da siempre el mismo color; por defecto es `aria-hidden` y con `conEtiqueta` expone `role="img"` y el nombre completo; los tres tamaños.
4. Crear `shared/persona-nombre/`. Pruebas: resuelve con cada uno de los tres ids; muestra el esqueleto mientras carga; muestra avatar y nombre al terminar; en falla muestra "Persona sin nombre"; al cambiar el id vuelve a resolver; `conAvatar` en `false` solo muestra el nombre.
5. Actualizar la cabecera de `core/layout/shell/` para mostrar el avatar y el nombre completo de la persona de la sesión (`personaId` de la sesión), y el nombre en el menú de usuario. Mientras carga o si falla, muestra el `usuario` como hasta ahora. Pruebas: con nombre resuelto se ve el nombre; en falla se ve el `usuario`.
6. Aplicar el diseño del brief: tamaños de avatar con proporciones del kit, tipografía del nombre, esqueleto sin animación con "reducir movimiento", y revisar el contraste del texto de las iniciales sobre los ocho colores. Verificación: capturas de la cabecera a 375 y 1280 px con una persona de nombre largo, y con dos personas distintas para ver colores diferentes.

## Criterios de aceptación

- [X] `ng build` sin errores ni advertencias nuevas y `npm test` pasa todas las pruebas.
- [X] Probado contra el backend real: la cabecera muestra el nombre completo y las iniciales de la persona que ingresó.
- [X] Dos personas distintas tienen avatares de color distinto, y la misma persona con otro rol conserva el suyo.
- [X] Resolver un `estudianteId` muestra el nombre de ese estudiante (cadena de tres llamadas).
- [X] Pedir el mismo id muchas veces a la vez hace una sola petición, y la segunda vez no hace ninguna.
- [X] Una falla muestra "Persona sin nombre", y un reintento posterior vuelve a pedir el dato.
- [X] Al cerrar sesión y entrar con otra persona, no queda ningún nombre de la sesión anterior.
- [X] Ni la caché ni la pantalla contienen RUT, correo, teléfono o fecha de nacimiento.
- [X] Las iniciales de "María José de la Fuente Rojas" son "MF".
- [X] El avatar es decorativo por defecto y no duplica el nombre para un lector de pantalla.
- [X] El texto de las iniciales tiene contraste de al menos 5,5:1 sobre cada uno de los ocho colores.
- [X] A 375 px de ancho un nombre largo no rompe la cabecera.

## Decisiones

- **Sí:** caché en memoria, no en `localStorage`. Son datos de personas, algunas menores de edad, y no deben sobrevivir al cierre de sesión.
- **Sí:** descartar al llegar todos los campos que no sean nombres. Menos datos guardados es menos datos expuestos.
- **Sí:** guardar la petición en curso, no solo el resultado, para no repetir llamadas cuando una tabla pide el mismo nombre en varias filas.
- **No:** guardar las fallas. Un error de red no debe dejar a una persona sin nombre para siempre.
- **Sí:** el color del avatar sale del `personaId`, no del nombre ni del rol, como define el kit de marca.
- **Sí:** el avatar es decorativo por defecto, porque el nombre ya acompaña.
- **No:** fotos de perfil. Son menores de edad; es una regla del kit de marca.
- **No:** una cola de peticiones. El navegador ya limita las conexiones simultáneas al mismo servidor, y la caché evita los repetidos.
- **Sí:** un texto de reserva legible ("Persona sin nombre") en vez de mostrar un id.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Una tabla con muchas personas distintas dispara muchas llamadas (hasta tres por estudiante) | La caché evita repetidos y el navegador limita la concurrencia. A futuro, un endpoint del backend que resuelva varios nombres en una llamada; queda anotado. |
| `GET /personas/{id}` devuelve RUT, correo y teléfono a cualquier usuario autenticado | El frontend descarta esos campos, pero el backend debería entregar solo el nombre a los roles sin permiso sobre datos personales. Queda como pendiente de seguridad del backend. |
| El nombre de una persona cambia durante la sesión y la caché queda desactualizada | Aceptado: la caché vive hasta cerrar la sesión. |
| Un apellido que empieza con una partícula ("de la Fuente") genera una inicial incorrecta | El kit omite las partículas; hay una prueba para este caso. |
| Un estudiante o apoderado sin `personaRol` activo hace fallar la cadena | La falla muestra "Persona sin nombre" y no rompe la pantalla. |

## Lo que **no** está en esta spec

- Un endpoint de nombres por lote en el backend.
- Búsqueda de personas por nombre o RUT.
- Fotos de perfil, ficha de persona y edición de datos.
- Avatares según el rol.

Cada uno, si se aborda, va en su propia spec.
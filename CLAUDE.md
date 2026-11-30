# SIGE Frontend

Frontend de **SIGE Escolar**, un sistema de gestión escolar (proyecto de portafolio). El backend son 9 microservicios Spring Boot detrás de un gateway; este repo es solo la interfaz web. Cliente ficticio: ver `docs/diseno-brief.md`.

## Reglas que siempre se cumplen
1. **No inventes endpoints, campos ni roles.** La única fuente de verdad de la API es `docs/api-contrato.md`. Si una pantalla necesita algo que no está ahí, no lo simules: anótalo en `docs/pendientes-backend.md` y avísame.
2. **Antes de implementar una funcionalidad, debe existir su spec** en `specs/` (formato `NN-nombre.md`) y estar en estado **Aprobado**; ese cambio lo hago yo. Si no existe, se crea con `/spec` y se espera mi aprobación. Las specs se implementan con `/spec-impl`, paso a paso. No cambies el alcance de una spec desde el código: los cambios van en la spec.
3. **Diseño:** sigue `docs/diseno-brief.md`. Prohibido el aspecto genérico de IA: fuente Inter por defecto, gradientes morados, tarjetas dentro de tarjetas, texto gris sobre fondos de color, iconos decorativos sin función. Usa los tokens de diseño definidos (colores, tipografía, espaciado); no valores sueltos.
4. Todo el texto visible está en **español de Chile**, claro y sin jerga técnica. Los mensajes de error del backend (`mensaje`) pueden mostrarse tal cual.
5. Cada pantalla maneja explícitamente los estados **cargando, vacío, error y sin permiso**.
6. Accesibilidad: foco visible, navegación por teclado, etiquetas en formularios, contraste suficiente.
7. **Marca:** usa solo los tokens de color, las fuentes y los iconos del kit en `public/`. No agregues colores ni librerías de iconos nuevas. El rojo de marca nunca es texto; los errores y las notas bajo 4,0 usan el rojo de alerta. Los avatares son iniciales con color por `personaId`, sin fotos.
8. **Skill de diseño (Impeccable):** úsala para construir y revisar interfaces (`craft`, `critique`, `audit`, `polish`) en modo *Operate* (aplicación interna, no landing). **Pero `docs/diseno-brief.md` y el kit de marca (`docs/marca/`, tokens `sige-*`, Fraunces y Atkinson Hyperlegible Next) mandan siempre sobre cualquier criterio estético de la skill.** Si la skill propone otra tipografía, otra paleta o más decoración, se ignora. No crees `PRODUCT.md` ni `DESIGN.md`: la fuente de verdad es el brief. No cambies el alcance de una spec por sugerencia de la skill.

## Stack
- **Angular** (última versión estable), componentes standalone, **signals**, control flow nuevo (`@if`, `@for`), `inject()`, guards e interceptores **funcionales**, formularios reactivos tipados.
- **Tailwind CSS** + **Angular CDK** (overlays, a11y). **No usar Angular Material.**
- TypeScript estricto. Sin `any`: tipa las respuestas con interfaces que reflejen `docs/api-contrato.md`.

## Conexión con el backend
- Base URL: `/api`, configurada en un único lugar (`core/config/entorno.ts`). En desarrollo, `ng serve` la reenvía al gateway (`http://localhost:8080`) con `proxy.conf.json`, así que no hace falta CORS.
- Login: `POST /api/identidad/auth/login`. Guarda el token; un interceptor agrega `Authorization: Bearer <token>`. Un 401 cierra la sesión y lleva a login.
- El login devuelve solo nombres de rol. El **`personaRolId` se lee decodificando el payload del JWT** (claim `roles: [{personaRolId, rol}]`). Si la persona tiene varios roles, hay un selector de rol activo y todas las acciones usan ese `personaRolId`.
- El actor (`personaRolId`) viaja en el body de muchas peticiones: siempre el del rol activo.
- Rutas protegidas por rol con guards; el menú muestra solo lo que el rol puede usar (los roles por endpoint están en el contrato).

## Estructura sugerida
```
src/app/
  core/        auth (servicio, interceptor, guards), api (cliente por servicio), layout
  features/    una carpeta por área: docente/, directivo/, inspector/, apoderado/, calendario/, mensajeria/
  shared/      componentes de UI reutilizables y pipes
specs/         una spec por funcionalidad (01-servicio-de-sesion.md, ...)
docs/          api-contrato.md, diseno-brief.md, marca/, pendientes-backend.md
```

## Flujo de trabajo por spec
1. Spec aprobada en `specs/NN-nombre.md` (se crea con `/spec`).
2. `/spec-impl NN-nombre` crea la rama `spec-NN-nombre` e implementa paso a paso, pausando para revisar cada cambio.
3. Implementa solo lo de la spec.
4. Revisa diseño y accesibilidad (`/impeccable critique` y `/impeccable audit`; revisa el comando exacto en el `SKILL.md` instalado).
5. Compila (`ng build`) sin errores ni warnings nuevos, y prueba el flujo contra el backend real.
6. Un commit por pantalla o cambio lógico, con mensaje corto en español.

## Comandos
- Desarrollo: `ng serve` (http://localhost:4200)
- Build: `ng build`
- Backend (en el repo `SIGE`): `docker compose up -d mysql kafka config-server eureka-server gateway ms-identidad-acceso` + los servicios que use la pantalla.


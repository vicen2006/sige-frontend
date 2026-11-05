# SIGE Escolar — Frontend

Interfaz web de **SIGE Escolar**, un sistema de gestión escolar (proyecto de portafolio). Consume el backend de microservicios [SIGE](https://github.com/vicen2006/SIGE) a través de su gateway.

Cliente ficticio: Colegio Santa Marta (Valparaíso). El criterio de diseño está en [`docs/diseno-brief.md`](docs/diseno-brief.md).

## Stack

- Angular 22 (componentes standalone, signals, control flow `@if` / `@for`)
- TypeScript estricto
- Tailwind CSS v4 + Angular CDK (sin Angular Material)
- Vitest para pruebas unitarias
- Tipografías Fraunces y Atkinson Hyperlegible Next, alojadas localmente

## Requisitos

- Node.js 20 o superior y npm
- El backend SIGE corriendo; el gateway debe responder en `http://localhost:8080`

## Puesta en marcha

```bash
npm install
npm start
```

La aplicación queda en `http://localhost:4200/`.

Otros comandos:

```bash
npm run build   # compilación de producción en dist/
npm test        # pruebas unitarias
```

## Estructura

```
src/app/
  core/       autenticación (servicio, interceptor, guards), cliente de API, layout
  features/   una carpeta por área: docente, directivo, inspector, apoderado, calendario, mensajería
  shared/     componentes reutilizables (por ejemplo, el avatar)
public/       marca, fuentes, iconos de interfaz e iconos de la app
docs/         contrato de API, brief de diseño, specs y pendientes del backend
```

## Documentación

| Documento | Contenido |
|---|---|
| [`docs/api-contrato.md`](docs/api-contrato.md) | Endpoints, roles, DTOs y errores del backend (única fuente de verdad de la API) |
| [`docs/diseno-brief.md`](docs/diseno-brief.md) | Identidad, densidad por rol, tono y principios de diseño |
| [`docs/marca/`](docs/marca/) | Referencia del kit de marca y tabla de contraste |
| [`docs/specs/`](docs/specs/) | Una especificación por pantalla, previa a implementarla |
| [`docs/pendientes-backend.md`](docs/pendientes-backend.md) | Lo que el frontend necesita y el backend aún no ofrece |
| [`CLAUDE.md`](CLAUDE.md) | Reglas de trabajo para desarrollar con Claude Code |

## Forma de trabajo

Desarrollo guiado por especificaciones: cada pantalla parte con una spec en `docs/specs/`, se implementa solo lo que dice y se revisa su diseño y accesibilidad antes de cerrarla.

## Autenticación

El inicio de sesión usa `POST /api/identidad/auth/login`. El token JWT se envía en cada petición con un interceptor, y las rutas y el menú dependen del rol activo (Directivo, Administrativo, Docente, Inspector, Apoderado o Estudiante).

## Estado

En construcción: base del proyecto, marca y diseño listos; siguiente paso, la autenticación y la primera pantalla.

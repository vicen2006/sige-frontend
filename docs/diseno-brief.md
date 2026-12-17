# Brief de diseño — Colegio Santa Marta de Valparaíso

> Cliente ficticio para el portafolio. Es lo que evita el aspecto genérico: cualquier pantalla nueva debe respetar este brief.

## El cliente (ficticio)
- **Nombre del colegio:** Colegio Santa Marta (ficticio)
- **Tipo / ciudad:** colegio particular subvencionado en Valparaíso, de prekínder a 4.º medio.
- **Valores o personalidad en 3 palabras:** ordenado, cercano, confiable.
- **Quiénes usan el sistema:** docentes (poco tiempo, uso diario), directivos (decisiones y aprobaciones), inspectores, apoderados (desde el celular), estudiantes.

## Sensación buscada
- Debe sentirse: como un libro de clases bien llevado: sobrio, cálido, claro y confiable.
- NO debe sentirse: corporativo frío, infantil, ni "dashboard SaaS genérico" (sin degradados morados, sin tarjetas idénticas apiladas, sin emojis de adorno).

## Identidad visual (kit en `public/`, ver `docs/marca/README.md`)
- **Concepto:** tres renglones de cuaderno recorridos por una S; la cinta roja es el marcador del libro de clases.
- **Colores** (`colores.css`): tinta `#1F3F8F` (primario), tapa `#16223F` (fondo oscuro y texto principal), papel `#F4EFE3` (fondo de página), blanco `#FDFAF3` (tarjetas), rojo marca `#C0474D` (solo marca, nunca texto corrido), rojo alerta `#B3262E` (errores, notas bajo 4,0, acciones destructivas), rojo claro `#E8878C` (rojo sobre fondo oscuro).
- **Tipografía:** Fraunces (títulos) y Atkinson Hyperlegible Next (texto), alojadas localmente.
- **Iconos:** Lucide + 3 propios (`sige-libro-clases`, `sige-apoderado`, `sige-anotacion`), estilo 24px trazo 2.
- **Avatares:** iniciales + color derivado del `personaId`; nunca fotos (son menores de edad).
- **Reglas del símbolo:** mínimo 16 px, aire de un cuarto de su ancho, no cambiar colores ni separar la S de la cinta.

## Densidad por rol
- **Directivo y Administrativo (escritorio):** compacta. Tablas densas, filtros visibles, varias columnas por pantalla.
- **Docente e Inspector:** intermedia, escritorio primero. Registrar notas y anotaciones en pocos clics.
- **Apoderado y Estudiante (celular):** aireada. Una columna, texto grande, objetivos táctiles de 44 px o más, una sola cosa importante por pantalla.

## Forma y profundidad
- **Radios:** pequeños y consistentes: 4 px en campos y botones, 8 px en tarjetas y diálogos. Sin píldoras ni círculos, salvo el avatar.
- **Sombras:** casi ninguna. La jerarquía se marca con filas de cuaderno (línea fina `--color-sige-tinta` al 15 %), bordes de 1 px y el contraste papel/blanco. Solo los menús flotantes y diálogos llevan una sombra suave.
- **Fondo:** papel `#F4EFE3`. Las tarjetas son `#FDFAF3` con borde, no sombra.
- **Rojo:** alerta `#B3262E` solo para errores, notas bajo 4,0 y acciones destructivas; nunca como decoración.

## Tono de los textos
- Cercano y en español de Chile, tuteando ("Revisa tus notas", "¿Quieres anular esta anotación?").
- Frases cortas y concretas; sin tecnicismos ni "Exception" ni códigos HTTP a la vista.
- Los errores dicen qué pasó y qué hacer ("No pudimos guardar la nota. Revisa tu conexión e inténtalo de nuevo").
- Los estados vacíos explican el siguiente paso. Las confirmaciones destructivas nombran lo que se va a perder.
- Fechas en formato chileno (dd-mm-aaaa) y notas con coma decimal (5,8). Excepción: en listas de actividad (notificaciones) se usa fecha relativa ("hace 2 horas", "ayer") y, desde 7 días, día y mes con palabras ("3 de diciembre", con año si no es el actual), según SPEC 08.

## Referencias (3 sitios o apps que te gusten, y por qué)
1. **Things 3 (Cultured Code):** calma visual, mucho aire y una sola acción principal por pantalla; guía para Apoderado y Estudiante en celular.
2. **Linear:** densidad bien resuelta en escritorio, teclado primero y jerarquía sin sombras; sirve de guía para el Directivo.
3. **GOV.UK Design System:** formularios claros, mensajes de error útiles y accesibilidad seria; guía para apoderado y estudiante en celular.

## Principios
- Cada pantalla tiene una acción principal obvia.
- Los estados vacíos explican qué hacer, no solo dicen "sin datos".
- Móvil primero para apoderado y estudiante; escritorio primero para docente, inspector y directivo.
- Accesibilidad como base: contraste AA, foco visible, nunca solo color para indicar estado (la nota bajo 4,0 lleva además icono o texto).
- Una nota o anotación nunca se borra en silencio: se anula con motivo y queda historial.

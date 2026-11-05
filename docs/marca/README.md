# SIGE Escolar — kit de marca

## La idea

**Tres renglones de cuaderno recorridos por un solo trazo: la S de SIGE.**
Un registro continuo que atraviesa todo, como la información que viaja entre los
servicios del sistema. La **cinta roja** es el marcador del libro de clases: la
fuente oficial única que SIGE viene a reemplazar. Azul tinta y rojo son,
literalmente, los dos lápices del profesor.

## Contenido

| Carpeta | Qué hay |
|---|---|
| `marca/` | `sige-mark`, `sige-lockup`, `sige-wordmark` (+ `-inverse` para fondo oscuro). Texto convertido a curvas, no dependen de fuentes. Cada archivo prefija sus IDs internos con su nombre (`sige-mark-m`, `sige-lockup-m`…), así que se pueden pegar varios inline en la misma página. |
| `iconos-app/` | `favicon.svg`, `favicon-32.png`, `favicon-16.png` (ajustado a píxel), `apple-touch-icon.png` 180, `icon-192/512.png`, `icon-512-maskable.png` (contenido al 80 %), `og-image.png` 1200×630, `manifest.webmanifest` |
| `fuentes/` | Fraunces variable (ejes wght + opsz) y Atkinson Hyperlegible Next 400/500/700, `.woff2` latin, con `fuentes.css` listo. Licencias OFL incluidas. |
| `iconos-ui/` | 43 íconos Lucide (ISC) + 3 propios en el mismo estilo 24/2: `sige-libro-clases`, `sige-apoderado`, `sige-anotacion`. |
| `avatares/` | `avatar.js`: regla de iniciales y color, `contraste.json` con la verificación. |
| `colores.css` | Tokens de color. |
| `_generador.py` | Script que regenera todo lo anterior (requiere los paquetes npm de Fontsource y lucide-static). |

## Colores — decisión sobre el rojo

Se adopta **#C0474D como rojo de marca** y cada rojo queda con un solo trabajo:

- `#C0474D` rojo marca → cinta del símbolo, "Escolar", línea de margen del rayado. Nunca para texto corrido (4,3:1 sobre papel).
- `#B3262E` rojo alerta → errores, notas bajo 4,0, acciones destructivas.
- `#E8878C` rojo claro → cualquiera de los anteriores sobre fondo oscuro.

## Reglas del símbolo

- Tamaño mínimo 16 px (usar `favicon-16.png`, que tiene los renglones alineados a píxel).
- Sobre papel o blanco: `sige-mark`. Sobre tapa oscura o tinta: `sige-mark-inverse`.
- Aire alrededor: al menos ¼ del ancho del símbolo.
- No cambiar colores, no rotar, no poner la S sin la cinta ni la cinta sin la S.

## `<head>`

```html
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="/favicon-16.png" sizes="16x16" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#1F3F8F">
<meta property="og:image" content="/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
```

## Avatares

Iniciales = primer nombre + apellido paterno ("María José de la Fuente" → **MF**),
saltando partículas. El color sale del `personaId`, no del nombre: una Persona
con varios roles tiene el mismo avatar en todos, y corregir un nombre no le cambia
el color. Paleta de 8 tonos sin rojos, todos ≥ 5,5:1 con el texto `#FDFAF3`.

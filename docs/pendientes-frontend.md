# Pendientes de frontend para próximas specs

Mejoras detectadas que cambian el alcance de una spec ya aprobada. No se implementan en su rama: cada una necesita una spec nueva (o un cambio aprobado de la existente).

## Notificaciones (de la crítica de diseño de SPEC 08, 2026-12-17)

- [ ] **Campana en error:** si la carga falla, la campana se ve igual que con 0 sin leer. Mostrar un estado propio (p. ej. nombre "Notificaciones, no pudimos cargarlas" y una marca discreta).
- [ ] **Aviso de "Marcar todas" con siguiente paso:** "No pudimos marcar N notificaciones. Revisa tu conexión e inténtalo de nuevo."
- [ ] **Marcar todas con confirmación o deshacer:** hoy es irreversible y es el control más destacado de la página; al menos bajarle el peso visual.
- [ ] **Fecha absoluta visible:** hoy la fecha completa solo está en `title` (solo ratón); mostrarla en la página o como texto para lectores de pantalla.
- [ ] **Texto del estado vacío:** "No tienes notificaciones nuevas" aparece aun sin ninguna notificación; proponer "Aún no tienes notificaciones".
- [ ] **Quitar la campana de cada fila** mientras no exista el catálogo de `tipoEvento` (no aporta información).
- [ ] **Negrita más liviana** en las no leídas largas (p. ej. `font-semibold`).
- [ ] **"Marcar todas" dentro del panel** de la campana.
- [ ] **Anunciar las nuevas del refresco** a lectores de pantalla (región viva).
- [ ] **Agrupar la lista por fecha** ("Hoy", "Esta semana", "Antes").
- [ ] **Marcar como vistas al abrir** el panel o la página, en vez del botón por fila (a evaluar con B13).

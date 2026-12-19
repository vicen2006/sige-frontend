import { DestroyRef, DOCUMENT, inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { ConfirmacionSalida } from '../../shared/confirmar-salida/confirmar-salida';

/** Lo implementa una página con formulario: `true` mientras haya algo escrito sin guardar. */
export interface ConCambiosSinGuardar {
  tieneCambiosSinGuardar(): boolean;
}

/**
 * `canDeactivate`: sin cambios sale directo; con cambios pregunta (Seguir editando / Salir sin guardar).
 * Después de guardar bien, la página deja de reportar cambios y no se pregunta.
 */
export const salidaSinGuardarGuard: CanDeactivateFn<ConCambiosSinGuardar> = (componente) => {
  if (!componente.tieneCambiosSinGuardar()) return true;
  return inject(ConfirmacionSalida).preguntar();
};

/**
 * Recargar o cerrar la pestaña con cambios activa el aviso nativo del navegador (su texto no se puede cambiar).
 * Se llama en el constructor de la página; el listener se quita al destruirla.
 */
export function avisarAlRecargar(tieneCambios: () => boolean): void {
  const ventana = inject(DOCUMENT).defaultView;
  if (!ventana) return;

  const alDescargar = (evento: BeforeUnloadEvent) => {
    if (!tieneCambios()) return;
    evento.preventDefault();
    // Navegadores antiguos solo muestran el aviso si se asigna `returnValue`.
    evento.returnValue = true;
  };
  ventana.addEventListener('beforeunload', alDescargar);
  inject(DestroyRef).onDestroy(() => ventana.removeEventListener('beforeunload', alDescargar));
}

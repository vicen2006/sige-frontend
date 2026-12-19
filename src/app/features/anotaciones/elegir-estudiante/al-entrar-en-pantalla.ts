import { afterNextRender, DestroyRef, Directive, ElementRef, inject, output } from '@angular/core';

/**
 * Avisa una sola vez, cuando el elemento entra en pantalla, y deja de observar.
 * Sin `IntersectionObserver` (navegador antiguo) avisa de inmediato: mejor pedir de más que no mostrar nada.
 */
@Directive({ selector: '[appAlEntrarEnPantalla]' })
export class AlEntrarEnPantalla {
  readonly appAlEntrarEnPantalla = output<void>();

  constructor() {
    const elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let observador: IntersectionObserver | null = null;

    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        this.appAlEntrarEnPantalla.emit();
        return;
      }
      observador = new IntersectionObserver((entradas) => {
        if (!entradas.some((e) => e.isIntersecting)) return;
        observador?.disconnect();
        observador = null;
        this.appAlEntrarEnPantalla.emit();
      });
      observador.observe(elemento);
    });

    inject(DestroyRef).onDestroy(() => observador?.disconnect());
  }
}

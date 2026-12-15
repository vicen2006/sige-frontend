import { BreakpointObserver } from '@angular/cdk/layout';
import { inject, Injectable, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

/** Desde este ancho la aplicación usa el diseño de escritorio (barra lateral fija). */
export const CONSULTA_ESCRITORIO = '(min-width: 1024px)';

/** Tamaño de la pantalla como señales. En las pruebas se reemplaza con `{ provide: Pantalla, useValue: ... }`. */
@Injectable({ providedIn: 'root' })
export class Pantalla {
  private readonly breakpoints = inject(BreakpointObserver);

  readonly esEscritorio: Signal<boolean> = toSignal(
    this.breakpoints.observe(CONSULTA_ESCRITORIO).pipe(map((estado) => estado.matches)),
    { initialValue: this.breakpoints.isMatched(CONSULTA_ESCRITORIO) },
  );
}

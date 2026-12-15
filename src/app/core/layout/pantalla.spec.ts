import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { CONSULTA_ESCRITORIO, Pantalla } from './pantalla';

describe('Pantalla', () => {
  function configurar(inicial: boolean) {
    const cambios = new Subject<BreakpointState>();
    const observador = {
      isMatched: (consulta: string) => consulta === CONSULTA_ESCRITORIO && inicial,
      observe: () => cambios,
    };
    TestBed.configureTestingModule({ providers: [{ provide: BreakpointObserver, useValue: observador }] });
    return { pantalla: TestBed.inject(Pantalla), cambios };
  }

  it('parte con el valor actual de la pantalla', () => {
    expect(configurar(true).pantalla.esEscritorio()).toBe(true);
  });

  it('se actualiza cuando cambia el ancho', () => {
    const { pantalla, cambios } = configurar(false);
    expect(pantalla.esEscritorio()).toBe(false);
    cambios.next({ matches: true, breakpoints: { [CONSULTA_ESCRITORIO]: true } });
    expect(pantalla.esEscritorio()).toBe(true);
  });
});

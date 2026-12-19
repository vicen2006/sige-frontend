import { Observable, of, Subject, Subscription, throwError } from 'rxjs';
import { crearLimitador } from './limitar-concurrencia';

/** Fuente controlable: cuenta cuántas están activas a la vez y deja terminarlas a mano. */
function crearFuentes(cantidad: number) {
  let activas = 0;
  let maximoActivas = 0;
  const iniciadas: number[] = [];
  const sujetos = Array.from({ length: cantidad }, () => new Subject<number>());

  const fuentes = sujetos.map(
    (sujeto, i) =>
      new Observable<number>((suscriptor) => {
        activas++;
        maximoActivas = Math.max(maximoActivas, activas);
        iniciadas.push(i);
        const sub = sujeto.subscribe(suscriptor);
        return () => {
          activas--;
          sub.unsubscribe();
        };
      }),
  );

  return {
    fuentes,
    iniciadas,
    activas: () => activas,
    maximoActivas: () => maximoActivas,
    terminar: (i: number) => {
      sujetos[i].next(i);
      sujetos[i].complete();
    },
    fallar: (i: number) => sujetos[i].error(new Error(`falla ${i}`)),
  };
}

describe('crearLimitador', () => {
  it('con 10 pedidos y límite 4 nunca hay más de 4 activos', () => {
    const limitador = crearLimitador(4);
    const f = crearFuentes(10);

    f.fuentes.forEach((fuente) => limitador.limitar(fuente).subscribe());
    expect(f.activas()).toBe(4);
    expect(f.iniciadas).toEqual([0, 1, 2, 3]);

    for (let i = 0; i < 10; i++) {
      f.terminar(i);
      expect(f.activas()).toBeLessThanOrEqual(4);
    }
    expect(f.maximoActivas()).toBe(4);
    expect(f.iniciadas).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(f.activas()).toBe(0);
  });

  it('al terminar uno empieza el siguiente en orden de llegada', () => {
    const limitador = crearLimitador(4);
    const f = crearFuentes(6);
    f.fuentes.forEach((fuente) => limitador.limitar(fuente).subscribe());

    f.terminar(2);
    expect(f.iniciadas).toEqual([0, 1, 2, 3, 4]);
    f.terminar(0);
    expect(f.iniciadas).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('entrega los valores y la finalización de la fuente', () => {
    const limitador = crearLimitador(4);
    const f = crearFuentes(1);
    const recibidos: number[] = [];
    let completo = false;

    limitador.limitar(f.fuentes[0]).subscribe({ next: (v) => recibidos.push(v), complete: () => (completo = true) });
    f.terminar(0);

    expect(recibidos).toEqual([0]);
    expect(completo).toBe(true);
  });

  it('cancelar un pedido en cola no lo ejecuta', () => {
    const limitador = crearLimitador(4);
    const f = crearFuentes(6);
    const subs: Subscription[] = f.fuentes.map((fuente) => limitador.limitar(fuente).subscribe());

    subs[4].unsubscribe();
    f.terminar(0);
    expect(f.iniciadas).toEqual([0, 1, 2, 3, 5]);
  });

  it('cancelar un pedido en curso libera su cupo', async () => {
    const limitador = crearLimitador(4);
    const f = crearFuentes(5);
    const subs = f.fuentes.map((fuente) => limitador.limitar(fuente).subscribe());

    subs[1].unsubscribe();
    await Promise.resolve();
    expect(f.iniciadas).toEqual([0, 1, 2, 3, 4]);
    expect(f.activas()).toBe(4);
  });

  it('cancelar un lote completo no arranca ninguno de sus pedidos en cola', async () => {
    const limitador = crearLimitador(4);
    const f = crearFuentes(6);
    const subs = f.fuentes.map((fuente) => limitador.limitar(fuente).subscribe());

    subs.forEach((s) => s.unsubscribe());
    await Promise.resolve();
    expect(f.iniciadas).toEqual([0, 1, 2, 3]);
    expect(f.activas()).toBe(0);
  });

  it('un error libera el cupo y llega al suscriptor', () => {
    const limitador = crearLimitador(4);
    const f = crearFuentes(5);
    const errores: unknown[] = [];
    f.fuentes.forEach((fuente) => limitador.limitar(fuente).subscribe({ error: (e: unknown) => errores.push(e) }));

    f.fallar(0);
    expect(errores).toHaveLength(1);
    expect(f.iniciadas).toEqual([0, 1, 2, 3, 4]);
    expect(f.activas()).toBe(4);
  });

  it('fuentes síncronas (por ejemplo, de la caché) liberan el cupo al instante', () => {
    const limitador = crearLimitador(1);
    const recibidos: string[] = [];

    limitador.limitar(of('a')).subscribe((v) => recibidos.push(v));
    limitador.limitar(throwError(() => new Error('x'))).subscribe({ error: () => recibidos.push('error') });
    limitador.limitar(of('b')).subscribe((v) => recibidos.push(v));

    expect(recibidos).toEqual(['a', 'error', 'b']);
  });

  it('no arranca nada hasta que alguien se suscribe', () => {
    const limitador = crearLimitador(4);
    const f = crearFuentes(1);

    const limitada = limitador.limitar(f.fuentes[0]);
    expect(f.iniciadas).toEqual([]);
    limitada.subscribe();
    expect(f.iniciadas).toEqual([0]);
  });
});

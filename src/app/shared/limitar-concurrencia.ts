import { finalize, Observable, Subscription, tap } from 'rxjs';

/** Un pedido en espera o en curso: arranca su fuente cuando hay cupo. */
interface Pedido {
  iniciar(): void;
}

/**
 * Limita cuántas fuentes (por ejemplo, cadenas de nombre) corren a la vez.
 * Cada `limitar(fuente)` es frío: se encola al suscribirse y arranca cuando hay cupo, en orden de llegada.
 * El cupo se libera cuando la fuente termina, falla o el suscriptor se desuscribe.
 * Desuscribirse de un pedido en cola lo saca de la cola sin ejecutarlo.
 */
export interface LimitadorConcurrencia {
  limitar<T>(fuente: Observable<T>): Observable<T>;
}

export function crearLimitador(maximo: number): LimitadorConcurrencia {
  const cola: Pedido[] = [];
  let activos = 0;

  function siguiente(): void {
    while (activos < maximo && cola.length > 0) {
      activos++;
      cola.shift()!.iniciar();
    }
  }

  return {
    limitar<T>(fuente: Observable<T>): Observable<T> {
      return new Observable<T>((suscriptor) => {
        let ejecucion: Subscription | null = null;
        let termino = false;

        // Al terminar, el siguiente arranca de inmediato. Al cancelar se espera a una microtarea: si se cancela
        // un lote (las filas de un curso al cambiar de curso), los pedidos en cola del lote salen antes de
        // que alguno alcance a arrancar.
        const liberar = () => {
          activos--;
          if (termino) siguiente();
          else queueMicrotask(siguiente);
        };

        const pedido: Pedido = {
          // `finalize` corre después del teardown de la fuente: el siguiente no arranca mientras esta siga abierta.
          iniciar: () => {
            ejecucion = fuente
              .pipe(
                tap({ complete: () => (termino = true), error: () => (termino = true) }),
                finalize(liberar),
              )
              .subscribe({
                next: (valor) => suscriptor.next(valor),
                error: (error: unknown) => suscriptor.error(error),
                complete: () => suscriptor.complete(),
              });
          },
        };

        cola.push(pedido);
        siguiente();

        return () => {
          const posicion = cola.indexOf(pedido);
          if (posicion !== -1) cola.splice(posicion, 1);
          ejecucion?.unsubscribe();
        };
      });
    },
  };
}

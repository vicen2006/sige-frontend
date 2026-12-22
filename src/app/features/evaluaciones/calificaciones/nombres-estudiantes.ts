import { signal } from '@angular/core';
import { defer, Subscription } from 'rxjs';
import { NombrePersona } from '../../../core/personas/personas.models';
import { PersonasService } from '../../../core/personas/personas.service';
import { LimitadorConcurrencia } from '../../../shared/limitar-concurrencia';

export type EstadoNombre =
  | { tipo: 'cargando' }
  | { tipo: 'listo'; nombre: NombrePersona }
  | { tipo: 'error' };

const CARGANDO: EstadoNombre = { tipo: 'cargando' };

/**
 * Nombres de los estudiantes de una pantalla, pedidos todos de una vez en el orden dado, por un limitador
 * (máximo N cadenas a la vez) y con la caché de `PersonasService`. Cada estudiante se puede reintentar solo.
 * `cancelar()` saca de la cola los pendientes; la página lo llama al destruirse o antes de una carga nueva.
 */
export class NombresEstudiantes {
  private readonly estados = signal<ReadonlyMap<number, EstadoNombre>>(new Map());
  private readonly pedidos = new Map<number, Subscription>();

  constructor(
    private readonly personas: PersonasService,
    private readonly limitador: LimitadorConcurrencia,
  ) {}

  estado(estudianteId: number): EstadoNombre {
    return this.estados().get(estudianteId) ?? CARGANDO;
  }

  /** Reemplaza la lista: cancela lo anterior y encola cada estudiante (sin repetir) en el orden recibido. */
  cargar(estudianteIds: readonly number[]): void {
    this.cancelar();
    this.estados.set(new Map());
    for (const id of new Set(estudianteIds)) this.pedir(id);
  }

  /** Vuelve a pedir solo ese estudiante (al final de la cola). */
  reintentar(estudianteId: number): void {
    this.pedidos.get(estudianteId)?.unsubscribe();
    this.pedir(estudianteId);
  }

  cancelar(): void {
    for (const pedido of this.pedidos.values()) pedido.unsubscribe();
    this.pedidos.clear();
  }

  private pedir(estudianteId: number): void {
    this.fijar(estudianteId, CARGANDO);
    // `defer`: la cadena (y su entrada en la caché) se crea solo cuando el limitador le da cupo.
    const pedido = this.limitador.limitar(defer(() => this.personas.porEstudianteId(estudianteId))).subscribe({
      next: (nombre) => this.fijar(estudianteId, { tipo: 'listo', nombre }),
      error: () => this.fijar(estudianteId, { tipo: 'error' }),
    });
    // Si la caché respondió al instante, el pedido ya terminó: no hace falta guardarlo.
    if (!pedido.closed) this.pedidos.set(estudianteId, pedido);
  }

  private fijar(estudianteId: number, estado: EstadoNombre): void {
    this.estados.update((estados) => new Map(estados).set(estudianteId, estado));
  }
}

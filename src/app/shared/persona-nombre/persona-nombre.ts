import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  InjectionToken,
  input,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { defer, Observable } from 'rxjs';
import { describirError } from '../../core/http/mensaje-error';
import { NombrePersona } from '../../core/personas/personas.models';
import { PersonasService } from '../../core/personas/personas.service';
import { Avatar } from '../avatar/avatar';
import { LimitadorConcurrencia } from '../limitar-concurrencia';

/**
 * Opcional: un componente con listas largas lo provee para que sus nombres pasen por un limitador
 * (máximo N cadenas a la vez). Sin él, cada nombre se pide de inmediato.
 */
export const LIMITADOR_NOMBRES = new InjectionToken<LimitadorConcurrencia>('LIMITADOR_NOMBRES');

type IdPersona =
  | { tipo: 'persona'; id: number }
  | { tipo: 'personaRol'; id: number }
  | { tipo: 'estudiante'; id: number };

/**
 * Avatar y nombre de una persona a partir de uno de sus ids.
 * Se usa una sola entrada de id a la vez; si llegan varias, manda `personaId`, luego `personaRolId`.
 */
@Component({
  selector: 'app-persona-nombre',
  imports: [Avatar],
  templateUrl: './persona-nombre.html',
  styleUrl: './persona-nombre.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex min-w-0 items-center' },
})
export class PersonaNombre {
  private readonly personas = inject(PersonasService);
  private readonly limitador = inject(LIMITADOR_NOMBRES, { optional: true });

  readonly personaId = input<number>();
  readonly personaRolId = input<number>();
  readonly estudianteId = input<number>();
  readonly conAvatar = input(true, { transform: booleanAttribute });
  /** Mientras sea `true` no pide el nombre y muestra el esqueleto (por ejemplo, una fila fuera de pantalla). */
  readonly enEspera = input(false, { transform: booleanAttribute });

  private readonly idPersona = computed<IdPersona | undefined>(() => {
    if (this.enEspera()) return undefined;
    const personaId = this.personaId();
    if (personaId !== undefined) return { tipo: 'persona', id: personaId };
    const personaRolId = this.personaRolId();
    if (personaRolId !== undefined) return { tipo: 'personaRol', id: personaRolId };
    const estudianteId = this.estudianteId();
    if (estudianteId !== undefined) return { tipo: 'estudiante', id: estudianteId };
    return undefined;
  }, { equal: (a, b) => a?.tipo === b?.tipo && a?.id === b?.id });

  protected readonly nombre = rxResource({
    params: () => this.idPersona(),
    stream: ({ params }) =>
      // `defer`: la cadena (y su entrada en la caché) se crea solo cuando el limitador le da cupo.
      this.limitador ? this.limitador.limitar(defer(() => this.cadena(params))) : this.cadena(params),
  });

  protected readonly cargando = computed(() => this.enEspera() || this.nombre.isLoading());

  protected readonly motivoFalla = computed(() => {
    const error = this.nombre.error();
    return error ? describirError(error).mensaje : null;
  });

  private cadena(id: IdPersona): Observable<NombrePersona> {
    switch (id.tipo) {
      case 'persona': return this.personas.porPersonaId(id.id);
      case 'personaRol': return this.personas.porPersonaRolId(id.id);
      case 'estudiante': return this.personas.porEstudianteId(id.id);
    }
  }
}

import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { describirError } from '../../core/http/mensaje-error';
import { PersonasService } from '../../core/personas/personas.service';
import { Avatar } from '../avatar/avatar';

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

  readonly personaId = input<number>();
  readonly personaRolId = input<number>();
  readonly estudianteId = input<number>();
  readonly conAvatar = input(true, { transform: booleanAttribute });

  private readonly idPersona = computed<IdPersona | undefined>(() => {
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
    stream: ({ params }) => {
      switch (params.tipo) {
        case 'persona': return this.personas.porPersonaId(params.id);
        case 'personaRol': return this.personas.porPersonaRolId(params.id);
        case 'estudiante': return this.personas.porEstudianteId(params.id);
      }
    },
  });

  protected readonly motivoFalla = computed(() => {
    const error = this.nombre.error();
    return error ? describirError(error).mensaje : null;
  });
}

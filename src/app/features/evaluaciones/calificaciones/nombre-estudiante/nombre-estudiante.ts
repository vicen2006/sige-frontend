import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Avatar } from '../../../../shared/avatar/avatar';
import { PersonaNombre } from '../../../../shared/persona-nombre/persona-nombre';
import { EstadoNombre } from '../nombres-estudiantes';

/**
 * Avatar y nombre de un estudiante de la lista de notas, con el estado que lleva la página.
 * Cargando: el esqueleto de `PersonaNombre`. Falla: el aviso y "Reintentar" de esta fila.
 * `idNombre` queda en el texto del nombre para que el campo de nota lo use en `aria-labelledby`.
 */
@Component({
  selector: 'app-nombre-estudiante',
  imports: [Avatar, PersonaNombre],
  templateUrl: './nombre-estudiante.html',
  styleUrl: './nombre-estudiante.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 items-center' },
})
export class NombreEstudiante {
  readonly estado = input.required<EstadoNombre>();
  readonly idNombre = input<string>();
  readonly reintentar = output<void>();
}

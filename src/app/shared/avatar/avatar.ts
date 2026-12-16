import { booleanAttribute, ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AVATAR_TEXTO, colorAvatar, iniciales } from '../avatar';

export type TamanoAvatar = 'sm' | 'md' | 'lg';

/**
 * Avatar de iniciales (nunca fotos). El color sale del `personaId`.
 * Decorativo por defecto, porque casi siempre va junto al nombre; con `conEtiqueta` se expone como imagen.
 */
@Component({
  selector: 'app-avatar',
  templateUrl: './avatar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0' },
})
export class Avatar {
  readonly personaId = input.required<number>();
  readonly nombres = input.required<string>();
  readonly apellidos = input.required<string>();
  readonly tamano = input<TamanoAvatar>('md');
  readonly conEtiqueta = input(false, { transform: booleanAttribute });

  protected readonly texto = computed(() => iniciales({ nombres: this.nombres(), apellidos: this.apellidos() }));
  protected readonly fondo = computed(() => colorAvatar(this.personaId()));
  protected readonly colorTexto = AVATAR_TEXTO;
  protected readonly nombreCompleto = computed(() => `${this.nombres()} ${this.apellidos()}`.trim());
}

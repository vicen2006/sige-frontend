import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RolSesion } from '../../core/auth/auth.models';
import { INFO_ROL, rolesUnicos } from '../../core/auth/roles-ui';

/** Lista de roles para elegir. Presentacional: solo avisa el `personaRolId` elegido. */
@Component({
  selector: 'app-selector-rol',
  templateUrl: './selector-rol.html',
  styleUrl: './selector-rol.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectorRol {
  readonly roles = input.required<RolSesion[]>();
  readonly elegido = output<number>();

  protected readonly opciones = computed(() =>
    rolesUnicos(this.roles()).map((r) => ({
      personaRolId: r.personaRolId,
      ...INFO_ROL[r.rol],
      icono: `url('/iconos-ui/${INFO_ROL[r.rol].icono}.svg')`,
    })),
  );
}

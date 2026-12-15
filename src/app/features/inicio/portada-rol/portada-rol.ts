import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AuthService } from '../../../core/auth/sesion/auth.service';
import { INFO_ROL } from '../../../core/auth/roles-ui';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';

/** Portada provisional de cada rol. La ruta la protege `rolGuard`, así que el rol activo es el de la portada. */
@Component({
  selector: 'app-portada-rol',
  imports: [EstadoVacio],
  templateUrl: './portada-rol.html',
  styleUrl: './portada-rol.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PortadaRol {
  private readonly auth = inject(AuthService);

  protected readonly usuario = computed(() => this.auth.sesion()?.usuario ?? '');
  protected readonly rol = computed(() => {
    const rol = this.auth.rolActivo();
    return rol ? INFO_ROL[rol.rol].titulo.toLowerCase() : '';
  });
}

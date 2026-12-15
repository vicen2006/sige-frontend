import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { inyectarInicioRolActivo } from '../inicio-rol-activo';

/** Destino de `rolGuard` cuando el rol activo no puede entrar a una página. */
@Component({
  selector: 'app-sin-permiso',
  imports: [RouterLink],
  templateUrl: './sin-permiso.html',
  styleUrl: '../pagina-sistema.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SinPermiso {
  protected readonly inicio = inyectarInicioRolActivo();
}

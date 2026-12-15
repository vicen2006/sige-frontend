import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { inyectarInicioRolActivo } from '../inicio-rol-activo';

/** Ruta comodín dentro del `Shell`: una dirección que no existe. */
@Component({
  selector: 'app-no-encontrado',
  imports: [RouterLink],
  templateUrl: './no-encontrado.html',
  styleUrl: '../pagina-sistema.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoEncontrado {
  protected readonly inicio = inyectarInicioRolActivo();
}

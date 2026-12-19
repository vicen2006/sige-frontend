import { Dialog, DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

interface DatosConfirmarSalida {
  idTitulo: string;
}

let siguienteId = 0;

/** Contenido del diálogo. Cierra con `true` (salir) o `false` (seguir editando). */
@Component({
  selector: 'app-confirmar-salida',
  templateUrl: './confirmar-salida.html',
  styleUrl: './confirmar-salida.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmarSalida {
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  protected readonly datos = inject<DatosConfirmarSalida>(DIALOG_DATA);
}

/**
 * Pregunta si salir con cambios sin guardar. El foco empieza en "Seguir editando" (lo seguro); Escape, clic
 * fuera o cerrar de otro modo también siguen editando. Al cerrar, el CDK devuelve el foco a donde estaba.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmacionSalida {
  private readonly dialog = inject(Dialog);

  /** Emite una vez: `true` para salir sin guardar. */
  preguntar(): Observable<boolean> {
    const idTitulo = `confirmar-salida-titulo-${siguienteId++}`;
    const ref = this.dialog.open<boolean, DatosConfirmarSalida>(ConfirmarSalida, {
      data: { idTitulo },
      role: 'alertdialog',
      ariaLabelledBy: idTitulo,
      autoFocus: '.seguir',
      restoreFocus: true,
      // Una navegación del navegador no debe cerrarlo por su cuenta: la respuesta decide si se sale.
      closeOnNavigation: false,
      backdropClass: 'cdk-overlay-dark-backdrop',
    });
    return ref.closed.pipe(map((salir) => salir === true));
  }
}

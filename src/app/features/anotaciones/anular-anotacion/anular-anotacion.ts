import { Dialog, DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { map, Observable, startWith } from 'rxjs';
import { MAX_MOTIVO_ANULACION } from '../../../core/anotaciones/anotaciones.models';
import { AnotacionesService } from '../../../core/anotaciones/anotaciones.service';
import { describirError } from '../../../core/http/mensaje-error';

/** Desde aquí quedan pocos caracteres: el contador se anuncia al cambiar. */
const AVISAR_DESDE_RESTANTES = 50;

interface DatosAnular {
  anotacionId: number;
  idTitulo: string;
  /** Un 422 (por ejemplo, ya la anularon): el panel vuelve a pedir la anotación sin cerrar el diálogo. */
  alRechazo: () => void;
}

function noVacio(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim().length === 0 ? { required: true } : null;
}

/**
 * Diálogo para anular una anotación con motivo obligatorio. Hace el PATCH y cierra con `true` solo si resultó;
 * un error se muestra dentro y conserva el motivo. Escape o Cancelar cierran sin petición.
 */
@Component({
  selector: 'app-anular-anotacion',
  imports: [ReactiveFormsModule],
  templateUrl: './anular-anotacion.html',
  styleUrl: './anular-anotacion.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnularAnotacion {
  private readonly servicio = inject(AnotacionesService);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  protected readonly datos = inject<DatosAnular>(DIALOG_DATA);

  protected readonly idCampo = `${this.datos.idTitulo}-motivo`;
  protected readonly maximo = MAX_MOTIVO_ANULACION;

  protected readonly motivo = new FormControl('', {
    nonNullable: true,
    validators: [noVacio, Validators.maxLength(MAX_MOTIVO_ANULACION)],
  });
  private readonly texto = toSignal(this.motivo.valueChanges.pipe(startWith('')), { requireSync: true });
  protected readonly largo = computed(() => this.texto().length);
  protected readonly avisarContador = computed(() => MAX_MOTIVO_ANULACION - this.largo() <= AVISAR_DESDE_RESTANTES);

  protected readonly intentado = signal(false);
  protected readonly anulando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected invalido(): boolean {
    return this.intentado() && this.motivo.invalid;
  }

  protected muyLargo(): boolean {
    return this.motivo.hasError('maxlength');
  }

  protected anular(campo: HTMLTextAreaElement): void {
    if (this.anulando()) return;
    this.intentado.set(true);
    if (this.motivo.invalid) {
      campo.focus();
      return;
    }

    this.error.set(null);
    this.anulando.set(true);
    // Mientras se envía, Escape y clic fuera no cierran: el resultado tiene que verse.
    this.ref.disableClose = true;
    this.servicio.anular(this.datos.anotacionId, this.motivo.value).subscribe({
      next: () => this.ref.close(true),
      error: (error: unknown) => {
        this.anulando.set(false);
        this.ref.disableClose = false;
        this.error.set(
          error instanceof HttpErrorResponse && error.status === 404
            ? 'No encontramos esta anotación'
            : describirError(error).mensaje,
        );
        if (error instanceof HttpErrorResponse && error.status === 422) this.datos.alRechazo();
      },
    });
  }
}

let siguienteId = 0;

@Injectable({ providedIn: 'root' })
export class DialogoAnular {
  private readonly dialog = inject(Dialog);

  /** Emite una vez: `true` si la anotación quedó anulada. */
  abrir(anotacionId: number, alRechazo: () => void): Observable<boolean> {
    const idTitulo = `anular-anotacion-${siguienteId++}`;
    const ref = this.dialog.open<boolean, DatosAnular>(AnularAnotacion, {
      data: { anotacionId, idTitulo, alRechazo },
      role: 'dialog',
      ariaLabelledBy: idTitulo,
      ariaDescribedBy: `${idTitulo}-texto`,
      autoFocus: 'textarea',
      restoreFocus: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
    });
    return ref.closed.pipe(map((anulada) => anulada === true));
  }
}

import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { MotivoCierre } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/auth.service';
import { ErrorLogin, MENSAJES_ERROR_LOGIN, traducirErrorLogin } from '../../../core/auth/errores-login';

const AVISOS_MOTIVO: Record<MotivoCierre, string> = {
  vencida: 'Tu sesión terminó por tiempo. Vuelve a ingresar.',
  rechazada: 'Tu sesión ya no es válida. Vuelve a ingresar.',
};

function noVacio(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim().length === 0 ? { required: true } : null;
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly ruta = inject(ActivatedRoute);

  private readonly campoPassword = viewChild.required<ElementRef<HTMLInputElement>>('password');

  protected readonly formulario = new FormGroup({
    usuario: new FormControl('', { nonNullable: true, validators: [noVacio] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected readonly intentado = signal(false);
  protected readonly enviando = signal(false);
  protected readonly verPassword = signal(false);
  protected readonly error = signal<ErrorLogin | null>(null);

  protected readonly mensajeError = (error: ErrorLogin): string => MENSAJES_ERROR_LOGIN[error];
  protected readonly aviso = this.leerAviso();

  protected alternarPassword(): void {
    this.verPassword.update((v) => !v);
  }

  protected enviar(): void {
    if (this.enviando()) return;
    this.intentado.set(true);
    if (this.formulario.invalid) return;

    const { usuario, password } = this.formulario.getRawValue();
    this.error.set(null);
    this.enviando.set(true);
    this.auth.iniciarSesion(usuario.trim(), password).subscribe({
      next: () => this.enviando.set(false),
      error: (e: unknown) => {
        this.enviando.set(false);
        this.error.set(traducirErrorLogin(e));
        this.formulario.controls.password.reset('');
        this.intentado.set(false);
        this.campoPassword().nativeElement.focus();
      },
    });
  }

  private leerAviso(): string | null {
    const motivo = this.ruta.snapshot.queryParamMap.get('motivo');
    return motivo === 'vencida' || motivo === 'rechazada' ? AVISOS_MOTIVO[motivo] : null;
  }
}

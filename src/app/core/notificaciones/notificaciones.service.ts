import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Subscription } from 'rxjs';
import { AuthService } from '../auth/sesion/auth.service';
import { ENTORNO } from '../config/entorno';
import { EstadoCargaNotificaciones, Notificacion } from './notificaciones.models';

const MAXIMO_RECIENTES = 5;

/**
 * Notificaciones de la persona de la sesión (no del rol activo: el contrato no las separa).
 * Un único estado para la campana y la página, así ambas muestran el mismo contador sin pedir dos veces.
 */
@Injectable({ providedIn: 'root' })
export class NotificacionesService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  private readonly personaId = computed(() => this.auth.sesion()?.personaId ?? null);
  private peticion: Subscription | null = null;

  private readonly _notificaciones = signal<Notificacion[]>([]);
  private readonly _estado = signal<EstadoCargaNotificaciones>('inicial');
  private readonly _error = signal<unknown>(null);

  /** De la más reciente a la más antigua. */
  readonly notificaciones = computed(() => [...this._notificaciones()].sort(masRecientePrimero));
  readonly estado = this._estado.asReadonly();
  readonly error = this._error.asReadonly();
  readonly sinLeer = computed(() => this._notificaciones().filter((n) => n.estado === 'ENVIADA').length);
  readonly recientes = computed(() => this.notificaciones().slice(0, MAXIMO_RECIENTES));

  constructor() {
    // Cerrar sesión (o entrar con otra persona) no deja nada de la anterior.
    effect(() => {
      this.personaId();
      untracked(() => this.vaciar());
    });
  }

  /** Carga la lista de la persona de la sesión. Sin sesión no hace nada. */
  cargar(): void {
    const personaId = this.personaId();
    if (personaId === null) return;

    this.peticion?.unsubscribe();
    this._estado.set('cargando');
    this._error.set(null);
    this.peticion = this.http
      .get<Notificacion[]>(`${ENTORNO.apiUrl}/comunicaciones/notificaciones/destinatario/${personaId}`)
      .subscribe({
        next: (lista) => {
          this._notificaciones.set(lista);
          this._estado.set('listo');
        },
        error: (error: unknown) => {
          this._error.set(error);
          this._estado.set('error');
        },
      });
  }

  private vaciar(): void {
    this.peticion?.unsubscribe();
    this.peticion = null;
    this._notificaciones.set([]);
    this._estado.set('inicial');
    this._error.set(null);
  }
}

function masRecientePrimero(a: Notificacion, b: Notificacion): number {
  return Date.parse(b.fechaCreacion) - Date.parse(a.fechaCreacion) || b.id - a.id;
}

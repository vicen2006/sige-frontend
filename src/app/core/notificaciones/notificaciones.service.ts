import { HttpClient } from '@angular/common/http';
import { computed, DestroyRef, DOCUMENT, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { catchError, count, filter, finalize, from, lastValueFrom, map, mergeMap, Observable, of, Subscription } from 'rxjs';
import { AuthService } from '../auth/sesion/auth.service';
import { ENTORNO } from '../config/entorno';
import { EstadoCargaNotificaciones, Notificacion } from './notificaciones.models';

const MAXIMO_RECIENTES = 5;
/** No hay endpoint masivo: marcar todas repite el PATCH, con este máximo de peticiones abiertas. */
const MAXIMO_MARCADOS_A_LA_VEZ = 3;
/** No hay push: se consulta cada minuto, solo con la pestaña visible. */
const INTERVALO_REFRESCO = 60_000;

/** `null` si el PATCH resultó (o es de una sesión anterior); si no, el error. */
type ResultadoMarcado = { error: unknown } | null;

/**
 * Notificaciones de la persona de la sesión (no del rol activo: el contrato no las separa).
 * Un único estado para la campana y la página, así ambas muestran el mismo contador sin pedir dos veces.
 */
@Injectable({ providedIn: 'root' })
export class NotificacionesService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly documento = inject(DOCUMENT);

  private readonly personaId = computed(() => this.auth.sesion()?.personaId ?? null);
  private peticion: Subscription | null = null;
  private refresco: Subscription | null = null;
  private temporizador: ReturnType<typeof setInterval> | null = null;
  /** Sube al vaciar: los PATCH de una sesión anterior ya no tocan el estado. */
  private generacion = 0;

  private readonly _notificaciones = signal<Notificacion[]>([]);
  private readonly _estado = signal<EstadoCargaNotificaciones>('inicial');
  private readonly _error = signal<unknown>(null);
  private readonly _marcando = signal<ReadonlySet<number>>(new Set());
  private readonly _erroresMarcado = signal<ReadonlyMap<number, unknown>>(new Map());

  /** De la más reciente a la más antigua. */
  readonly notificaciones = computed(() => [...this._notificaciones()].sort(masRecientePrimero));
  readonly estado = this._estado.asReadonly();
  readonly error = this._error.asReadonly();
  readonly sinLeer = computed(() => this._notificaciones().filter((n) => n.estado === 'ENVIADA').length);
  readonly recientes = computed(() => this.notificaciones().slice(0, MAXIMO_RECIENTES));
  /** Ids con un PATCH en curso. */
  readonly marcando = this._marcando.asReadonly();
  /** Error del último intento de marcar cada notificación (solo marcado individual). */
  readonly erroresMarcado = this._erroresMarcado.asReadonly();

  constructor() {
    // Cerrar sesión (o entrar con otra persona) no deja nada de la anterior. Sin sesión no hay refresco.
    effect(() => {
      const personaId = this.personaId();
      untracked(() => {
        this.detenerRefresco();
        this.vaciar();
        if (personaId !== null) this.iniciarRefresco();
      });
    });

    const alCambiarVisibilidad = () => {
      if (this.pestanaVisible()) this.refrescar();
    };
    this.documento.addEventListener('visibilitychange', alCambiarVisibilidad);
    inject(DestroyRef).onDestroy(() => {
      this.documento.removeEventListener('visibilitychange', alCambiarVisibilidad);
      this.detenerRefresco();
    });
  }

  /** Carga la lista de la persona de la sesión. Sin sesión no hace nada. */
  cargar(): void {
    const personaId = this.personaId();
    if (personaId === null) return;

    this.peticion?.unsubscribe();
    this.refresco?.unsubscribe();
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

  /**
   * Vuelve a pedir la lista en segundo plano: no pasa por `cargando` y un fallo no cambia nada
   * (se conserva la lista anterior, sin aviso). Si una carga o un refresco ya están en curso, no hace nada.
   */
  private refrescar(): void {
    const personaId = this.personaId();
    if (personaId === null || this._estado() === 'cargando' || this.refresco) return;

    this.refresco = this.http
      .get<Notificacion[]>(`${ENTORNO.apiUrl}/comunicaciones/notificaciones/destinatario/${personaId}`)
      .pipe(finalize(() => (this.refresco = null)))
      .subscribe({
        next: (lista) => {
          this._notificaciones.set(this.combinarConLocal(lista));
          this._estado.set('listo');
          this._error.set(null);
        },
        error: () => undefined,
      });
  }

  /**
   * Una notificación solo va de ENVIADA a LEIDA: si aquí ya está LEIDA (marcado optimista en curso o
   * terminado después de que salió el GET), se conserva la fila local. Así el refresco no pisa un marcado.
   */
  private combinarConLocal(lista: Notificacion[]): Notificacion[] {
    const locales = new Map(this._notificaciones().map((n) => [n.id, n]));
    return lista.map((n) => {
      const local = locales.get(n.id);
      return local?.estado === 'LEIDA' && n.estado === 'ENVIADA' ? local : n;
    });
  }

  private iniciarRefresco(): void {
    this.temporizador = setInterval(() => {
      if (this.pestanaVisible()) this.refrescar();
    }, INTERVALO_REFRESCO);
  }

  private detenerRefresco(): void {
    if (this.temporizador !== null) clearInterval(this.temporizador);
    this.temporizador = null;
    this.refresco?.unsubscribe();
    this.refresco = null;
  }

  private pestanaVisible(): boolean {
    return this.documento.visibilityState === 'visible';
  }

  /** Optimista: la fila pasa a LEIDA al instante; si el PATCH falla, vuelve a ENVIADA y guarda el error. */
  marcarLeida(id: number): void {
    if (!this.aplicarLeida(id)) return;
    this.quitarError(id);
    this.enviarLeida(id).subscribe((resultado) => {
      if (resultado !== null) this.guardarError(id, resultado.error);
    });
  }

  /**
   * Marca todas las ENVIADA cargadas, con máximo 3 PATCH a la vez. Las que fallan no detienen a las demás.
   * Resuelve con la cantidad que falló.
   */
  marcarTodas(): Promise<number> {
    const ids = this._notificaciones()
      .filter((n) => n.estado === 'ENVIADA')
      .map((n) => n.id)
      .filter((id) => this.aplicarLeida(id));
    ids.forEach((id) => this.quitarError(id));

    return lastValueFrom(
      from(ids).pipe(
        mergeMap((id) => this.enviarLeida(id), MAXIMO_MARCADOS_A_LA_VEZ),
        filter((resultado) => resultado !== null),
        count(),
      ),
    );
  }

  /** Pasa la fila a LEIDA. Devuelve false si no está ENVIADA o ya tiene un PATCH en curso. */
  private aplicarLeida(id: number): boolean {
    const fila = this._notificaciones().find((n) => n.id === id);
    if (!fila || fila.estado !== 'ENVIADA' || this._marcando().has(id)) return false;

    this.reemplazar(id, { estado: 'LEIDA', fechaLectura: new Date().toISOString() });
    this._marcando.update((ids) => new Set(ids).add(id));
    return true;
  }

  private enviarLeida(id: number): Observable<ResultadoMarcado> {
    const generacion = this.generacion;
    const vigente = () => generacion === this.generacion;

    return this.http
      .patch<void>(`${ENTORNO.apiUrl}/comunicaciones/notificaciones/${id}/marcar-leida`, null)
      .pipe(
        map((): ResultadoMarcado => null),
        catchError((error: unknown) => {
          // De una sesión anterior: se descarta como si nada.
          if (!vigente()) return of(null);
          this.reemplazar(id, { estado: 'ENVIADA', fechaLectura: null });
          return of({ error });
        }),
        finalize(() => {
          if (!vigente()) return;
          this._marcando.update((ids) => {
            const resto = new Set(ids);
            resto.delete(id);
            return resto;
          });
        }),
      );
  }

  private reemplazar(id: number, cambios: Pick<Notificacion, 'estado' | 'fechaLectura'>): void {
    this._notificaciones.update((lista) => lista.map((n) => (n.id === id ? { ...n, ...cambios } : n)));
  }

  private guardarError(id: number, error: unknown): void {
    this._erroresMarcado.update((errores) => new Map(errores).set(id, error));
  }

  private quitarError(id: number): void {
    if (!this._erroresMarcado().has(id)) return;
    this._erroresMarcado.update((errores) => {
      const resto = new Map(errores);
      resto.delete(id);
      return resto;
    });
  }

  private vaciar(): void {
    this.generacion++;
    this.peticion?.unsubscribe();
    this.peticion = null;
    this._notificaciones.set([]);
    this._estado.set('inicial');
    this._error.set(null);
    this._marcando.set(new Set());
    this._erroresMarcado.set(new Map());
  }
}

function masRecientePrimero(a: Notificacion, b: Notificacion): number {
  return Date.parse(b.fechaCreacion) - Date.parse(a.fechaCreacion) || b.id - a.id;
}

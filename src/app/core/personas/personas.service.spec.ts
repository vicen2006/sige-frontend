import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Sesion } from '../auth/auth.models';
import { AuthService } from '../auth/sesion/auth.service';
import { NombrePersona, PersonaRespuesta } from './personas.models';
import { PersonasService } from './personas.service';

const SESION: Sesion = { token: 't', personaId: 1, usuario: 'ana', expiraEn: Date.now() + 3_600_000, roles: [] };

const PERSONA: PersonaRespuesta = {
  id: 12,
  rutDocumentoIdentidad: '12.345.678-9',
  nombres: 'María José',
  apellidos: 'de la Fuente Rojas',
  fechaNacimiento: '2012-04-01',
  email: 'mj@colegio.cl',
  telefono: '+56911111111',
  usuario: 'mjfuente',
};

const NOMBRE: NombrePersona = {
  personaId: 12,
  nombres: 'María José',
  apellidos: 'de la Fuente Rojas',
  nombreCompleto: 'María José de la Fuente Rojas',
  nombreLista: 'de la Fuente Rojas, María José',
};

describe('PersonasService', () => {
  let servicio: PersonasService;
  let http: HttpTestingController;
  const sesion = signal<Sesion | null>(SESION);

  beforeEach(() => {
    sesion.set(SESION);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { sesion } },
      ],
    });
    servicio = TestBed.inject(PersonasService);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });

  afterEach(() => http.verify());

  describe('cadenas de resolución', () => {
    it('personaId hace 1 llamada', () => {
      let resultado: NombrePersona | undefined;
      servicio.porPersonaId(12).subscribe((n) => (resultado = n));
      http.expectOne('/api/identidad/personas/12').flush(PERSONA);
      expect(resultado).toEqual(NOMBRE);
    });

    it('personaRolId hace 2 llamadas', () => {
      let resultado: NombrePersona | undefined;
      servicio.porPersonaRolId(30).subscribe((n) => (resultado = n));
      http.expectOne('/api/identidad/persona-roles/30').flush({
        id: 30, personaId: 12, nombreRol: 'ESTUDIANTE', estado: 'ACTIVO', fechaInicio: '2026-03-01', fechaTermino: '',
      });
      http.expectOne('/api/identidad/personas/12').flush(PERSONA);
      expect(resultado).toEqual(NOMBRE);
    });

    it('estudianteId hace 3 llamadas', () => {
      let resultado: NombrePersona | undefined;
      servicio.porEstudianteId(5).subscribe((n) => (resultado = n));
      http.expectOne('/api/estudiantes/estudiantes/5').flush({ id: 5, personaRolId: 30 });
      http.expectOne('/api/identidad/persona-roles/30').flush({
        id: 30, personaId: 12, nombreRol: 'ESTUDIANTE', estado: 'ACTIVO', fechaInicio: '2026-03-01', fechaTermino: '',
      });
      http.expectOne('/api/identidad/personas/12').flush(PERSONA);
      expect(resultado).toEqual(NOMBRE);
    });
  });

  describe('caché', () => {
    it('pedir el mismo id cinco veces a la vez hace una sola llamada', () => {
      const resultados: NombrePersona[] = [];
      for (let i = 0; i < 5; i++) servicio.porPersonaId(12).subscribe((n) => resultados.push(n));
      http.expectOne('/api/identidad/personas/12').flush(PERSONA);
      expect(resultados).toHaveLength(5);
      expect(resultados.every((n) => n.nombreCompleto === NOMBRE.nombreCompleto)).toBe(true);
    });

    it('un pedido posterior no vuelve a llamar', () => {
      servicio.porPersonaId(12).subscribe();
      http.expectOne('/api/identidad/personas/12').flush(PERSONA);

      let resultado: NombrePersona | undefined;
      servicio.porPersonaId(12).subscribe((n) => (resultado = n));
      http.expectNone('/api/identidad/personas/12');
      expect(resultado).toEqual(NOMBRE);
    });

    it('una falla no se guarda y el reintento vuelve a llamar', () => {
      let fallo = false;
      servicio.porPersonaId(12).subscribe({ error: () => (fallo = true) });
      http.expectOne('/api/identidad/personas/12').flush(null, { status: 500, statusText: 'Error' });
      expect(fallo).toBe(true);

      let resultado: NombrePersona | undefined;
      servicio.porPersonaId(12).subscribe((n) => (resultado = n));
      http.expectOne('/api/identidad/personas/12').flush(PERSONA);
      expect(resultado).toEqual(NOMBRE);
    });

    it('una falla al final de la cadena tampoco queda guardada en los pasos anteriores', () => {
      servicio.porEstudianteId(5).subscribe({ error: () => undefined });
      http.expectOne('/api/estudiantes/estudiantes/5').flush({ id: 5, personaRolId: 30 });
      http.expectOne('/api/identidad/persona-roles/30').flush({
        id: 30, personaId: 12, nombreRol: 'ESTUDIANTE', estado: 'ACTIVO', fechaInicio: '2026-03-01', fechaTermino: '',
      });
      http.expectOne('/api/identidad/personas/12').flush(null, { status: 503, statusText: 'Error' });

      servicio.porEstudianteId(5).subscribe();
      http.expectOne('/api/estudiantes/estudiantes/5').flush({ id: 5, personaRolId: 30 });
      http.expectOne('/api/identidad/persona-roles/30').flush({
        id: 30, personaId: 12, nombreRol: 'ESTUDIANTE', estado: 'ACTIVO', fechaInicio: '2026-03-01', fechaTermino: '',
      });
      http.expectOne('/api/identidad/personas/12').flush(PERSONA);
    });

    it('cerrar sesión vacía la caché', () => {
      servicio.porPersonaId(12).subscribe();
      http.expectOne('/api/identidad/personas/12').flush(PERSONA);

      sesion.set(null);
      TestBed.tick();
      sesion.set({ ...SESION, personaId: 2, usuario: 'otra' });
      TestBed.tick();

      servicio.porPersonaId(12).subscribe();
      http.expectOne('/api/identidad/personas/12').flush(PERSONA);
    });

    it('lo guardado no incluye datos sensibles', () => {
      servicio.porPersonaId(12).subscribe();
      http.expectOne('/api/identidad/personas/12').flush(PERSONA);

      let guardado: NombrePersona | undefined;
      servicio.porPersonaId(12).subscribe((n) => (guardado = n));
      const texto = JSON.stringify(guardado);
      for (const sensible of ['12.345.678-9', '2012-04-01', 'mj@colegio.cl', '+56911111111', 'mjfuente']) {
        expect(texto).not.toContain(sensible);
      }
    });
  });
});

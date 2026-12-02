import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

function base64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  const binario = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function crearToken(usuario = 'ana'): string {
  const payload = {
    sub: '12',
    usuario,
    exp: Math.floor(Date.now() / 1000) + 3600,
    roles: [{ personaRolId: 7, rol: 'DOCENTE' }],
  };
  return `${base64Url('{"alg":"HS256"}')}.${base64Url(JSON.stringify(payload))}.firma`;
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let controlador: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controlador = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    auth.cerrarSesion();
    controlador.verify();
  });

  function conSesion(): string {
    const token = crearToken();
    localStorage.setItem('sige:sesion:v1', token);
    auth.restaurar();
    return token;
  }

  describe('token', () => {
    it('agrega Bearer a una petición a la API con sesión', () => {
      const token = conSesion();
      http.get('/api/docente/cursos').subscribe();
      const req = controlador.expectOne('/api/docente/cursos');
      expect(req.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
      req.flush({});
    });

    it('no lo agrega sin sesión', () => {
      http.get('/api/docente/cursos').subscribe();
      const req = controlador.expectOne('/api/docente/cursos');
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({});
    });

    it('no lo agrega al login', () => {
      conSesion();
      http.post('/api/identidad/auth/login', {}).subscribe();
      const req = controlador.expectOne('/api/identidad/auth/login');
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({});
    });

    it('no lo agrega a un URL fuera de la API', () => {
      conSesion();
      http.get('https://otro.sitio/api/x').subscribe();
      const req = controlador.expectOne('https://otro.sitio/api/x');
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({});
    });

    it('no lo agrega a un URL que solo empieza igual que la API', () => {
      conSesion();
      http.get('/apix/y').subscribe();
      const req = controlador.expectOne('/apix/y');
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({});
    });
  });

  describe('401', () => {
    it('con sesión cierra la sesión como rechazada y propaga el error', () => {
      conSesion();
      let estado: number | null = null;
      http.get('/api/docente/cursos').subscribe({ error: (e) => (estado = e.status) });
      controlador.expectOne('/api/docente/cursos').flush({}, { status: 401, statusText: 'No autorizado' });
      expect(estado).toBe(401);
      expect(auth.estaAutenticado()).toBe(false);
      expect(auth.motivoCierre()).toBe('rechazada');
    });

    it('del login no cierra nada y propaga el error', () => {
      conSesion();
      let estado: number | null = null;
      http.post('/api/identidad/auth/login', {}).subscribe({ error: (e) => (estado = e.status) });
      controlador.expectOne('/api/identidad/auth/login').flush({}, { status: 401, statusText: 'No autorizado' });
      expect(estado).toBe(401);
      expect(auth.estaAutenticado()).toBe(true);
    });

    it('de una petición con un token distinto al de la sesión actual no cierra la sesión', () => {
      conSesion();
      http.get('/api/docente/cursos').subscribe({ error: () => undefined });
      const req = controlador.expectOne('/api/docente/cursos');

      // La persona reingresa mientras la petición sigue en vuelo.
      auth.cerrarSesion();
      localStorage.setItem('sige:sesion:v1', crearToken('otra'));
      auth.restaurar();

      req.flush({}, { status: 401, statusText: 'No autorizado' });
      expect(auth.estaAutenticado()).toBe(true);
      expect(auth.motivoCierre()).toBeNull();
    });

    it('dos 401 simultáneos dejan el motivo en rechazada y no fallan', () => {
      conSesion();
      let errores = 0;
      http.get('/api/a').subscribe({ error: () => errores++ });
      http.get('/api/b').subscribe({ error: () => errores++ });
      controlador.expectOne('/api/a').flush({}, { status: 401, statusText: 'No autorizado' });
      controlador.expectOne('/api/b').flush({}, { status: 401, statusText: 'No autorizado' });
      expect(errores).toBe(2);
      expect(auth.motivoCierre()).toBe('rechazada');
    });
  });

  describe('otros errores', () => {
    for (const estado of [403, 404, 500]) {
      it(`un ${estado} no toca la sesión y propaga el error`, () => {
        conSesion();
        let recibido: number | null = null;
        http.get('/api/docente/cursos').subscribe({ error: (e) => (recibido = e.status) });
        controlador.expectOne('/api/docente/cursos').flush({}, { status: estado, statusText: 'Error' });
        expect(recibido).toBe(estado);
        expect(auth.estaAutenticado()).toBe(true);
      });
    }

    it('un error de red no toca la sesión', () => {
      conSesion();
      let fallo = false;
      http.get('/api/docente/cursos').subscribe({ error: () => (fallo = true) });
      controlador.expectOne('/api/docente/cursos').error(new ProgressEvent('error'));
      expect(fallo).toBe(true);
      expect(auth.estaAutenticado()).toBe(true);
    });
  });
});

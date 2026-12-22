import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { AuthService } from './core/auth/sesion/auth.service';

function base64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  const binario = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function crearToken(roles = [{ personaRolId: 7, rol: 'DOCENTE' }]): string {
  const payload = {
    sub: '12',
    usuario: 'ana',
    exp: Math.floor(Date.now() / 1000) + 3600,
    roles,
  };
  return `${base64Url('{"alg":"HS256"}')}.${base64Url(JSON.stringify(payload))}.firma`;
}

/** La cabecera pide el nombre de la persona de la sesión; mientras siga pendiente, `whenStable()` no termina. */
function responderNombre(): void {
  for (const peticion of TestBed.inject(HttpTestingController).match('/api/identidad/personas/12')) {
    peticion.flush({ id: 12, nombres: 'Ana', apellidos: 'Pérez', usuario: 'ana' });
  }
}

describe('rutas de la aplicación', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
  });

  it('/ lleva a /login', async () => {
    await RouterTestingHarness.create('/');
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it('/login tiene el título de la pestaña', async () => {
    await RouterTestingHarness.create('/login');
    expect(document.title).toBe('Ingresar · SIGE Escolar');
  });

  it('con sesión y rol activo, /login lleva al inicio del rol', async () => {
    localStorage.setItem('sige:sesion:v1', crearToken());
    TestBed.inject(AuthService).restaurar();
    await RouterTestingHarness.create('/login');
    expect(TestBed.inject(Router).url).toBe('/docente');
  });

  it('/elegir-rol tiene el título de la pestaña', async () => {
    localStorage.setItem('sige:sesion:v1', crearToken([
      { personaRolId: 7, rol: 'DOCENTE' },
      { personaRolId: 9, rol: 'APODERADO' },
    ]));
    TestBed.inject(AuthService).restaurar();
    await RouterTestingHarness.create('/elegir-rol');
    expect(TestBed.inject(Router).url).toBe('/elegir-rol');
    expect(document.title).toBe('Elegir rol · SIGE Escolar');
  });

  it('sin sesión, /elegir-rol lleva a /login', async () => {
    await RouterTestingHarness.create('/elegir-rol');
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it('con rol activo, /elegir-rol lleva al inicio del rol', async () => {
    localStorage.setItem('sige:sesion:v1', crearToken());
    TestBed.inject(AuthService).restaurar();
    await RouterTestingHarness.create('/elegir-rol');
    expect(TestBed.inject(Router).url).toBe('/docente');
  });

  describe('portadas por rol', () => {
    const PORTADAS: [string, string, string][] = [
      ['DIRECTIVO', '/directivo', 'directivo'],
      ['ADMINISTRATIVO', '/administrativo', 'administrativo'],
      ['DOCENTE', '/docente', 'docente'],
      ['INSPECTOR', '/inspector', 'inspector'],
      ['APODERADO', '/apoderado', 'apoderado'],
      ['ESTUDIANTE', '/estudiante', 'estudiante'],
    ];

    afterEach(() => TestBed.inject(AuthService).cerrarSesion());

    for (const [rol, ruta, nombre] of PORTADAS) {
      it(`${rol} entra a ${ruta} dentro del marco`, async () => {
        localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 3, rol }]));
        TestBed.inject(AuthService).restaurar();
        const harness = await RouterTestingHarness.create(ruta);
        const el = harness.fixture.nativeElement as HTMLElement;

        expect(TestBed.inject(Router).url).toBe(ruta);
        expect(el.querySelector('app-shell main app-portada-rol')).not.toBeNull();
        expect(el.querySelector('h1')!.textContent).toBe('Hola, ana');
        const vacio = el.querySelector('app-portada-rol app-estado-vacio')!;
        expect(vacio.querySelector('h2')!.textContent!.trim()).toBe(`Tu panel de ${nombre} se está preparando.`);
        expect(vacio.textContent).toContain('Muy pronto encontrarás aquí tus herramientas.');
        expect(document.title).toBe('Inicio · SIGE Escolar');
      });
    }

    it('un rol distinto es redirigido a /sin-permiso', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken());
      TestBed.inject(AuthService).restaurar();
      await RouterTestingHarness.create('/directivo');
      expect(TestBed.inject(Router).url).toBe('/sin-permiso');
    });

    it('sin sesión, una portada lleva a /login con retorno', async () => {
      await RouterTestingHarness.create('/docente');
      expect(TestBed.inject(Router).url).toBe('/login?retorno=%2Fdocente');
    });

    it('el rol distinto ve la página sin permiso dentro del marco', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 9, rol: 'APODERADO' }]));
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/directivo');
      const el = harness.fixture.nativeElement as HTMLElement;

      expect(TestBed.inject(Router).url).toBe('/sin-permiso');
      expect(el.querySelector('app-shell main app-sin-permiso')).not.toBeNull();
      expect(el.querySelector('h1')!.textContent).toBe('No tienes permiso para ver esto');
      expect(el.textContent).toContain('Tu rol actual no puede entrar a esta página.');
      expect(document.title).toBe('Sin permiso · SIGE Escolar');
    });

    it('la carga inicial no mueve el foco a main', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken());
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/docente');
      TestBed.tick();
      expect(document.activeElement).not.toBe(harness.fixture.nativeElement.querySelector('main#contenido'));
    });

    it('el foco pasa a main al terminar la navegación', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken());
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/docente');
      const el = harness.fixture.nativeElement as HTMLElement;
      el.querySelector<HTMLAnchorElement>('a')!.focus();

      await harness.navigateByUrl('/notificaciones');
      TestBed.tick();
      expect(document.activeElement).toBe(el.querySelector('main#contenido'));
    });

    it('si solo cambian los query params, el foco no se mueve a main', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken());
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/docente');
      const el = harness.fixture.nativeElement as HTMLElement;
      const enlace = el.querySelector<HTMLAnchorElement>('a')!;
      enlace.focus();

      await harness.navigateByUrl('/docente?otra=1');
      TestBed.tick();
      expect(document.activeElement).toBe(enlace);
    });
  });

  describe('notificaciones', () => {
    afterEach(() => TestBed.inject(AuthService).cerrarSesion());

    for (const rol of ['DIRECTIVO', 'ADMINISTRATIVO', 'DOCENTE', 'INSPECTOR', 'APODERADO', 'ESTUDIANTE']) {
      it(`${rol} entra a /notificaciones dentro del marco`, async () => {
        localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 3, rol }]));
        TestBed.inject(AuthService).restaurar();
        const harness = await RouterTestingHarness.create('/notificaciones');
        const el = harness.fixture.nativeElement as HTMLElement;

        expect(TestBed.inject(Router).url).toBe('/notificaciones');
        expect(el.querySelector('app-shell main app-pagina-notificaciones')).not.toBeNull();
        expect(document.title).toBe('Notificaciones · SIGE Escolar');
      });
    }

    it('sin sesión, /notificaciones lleva a /login con retorno', async () => {
      await RouterTestingHarness.create('/notificaciones');
      expect(TestBed.inject(Router).url).toBe('/login?retorno=%2Fnotificaciones');
    });
  });

  describe('anotaciones', () => {
    afterEach(() => TestBed.inject(AuthService).cerrarSesion());

    for (const rol of ['INSPECTOR', 'DIRECTIVO']) {
      it(`${rol} entra a /anotaciones dentro del marco`, async () => {
        localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 3, rol }]));
        TestBed.inject(AuthService).restaurar();
        const harness = await RouterTestingHarness.create('/anotaciones');
        const el = harness.fixture.nativeElement as HTMLElement;

        expect(TestBed.inject(Router).url).toBe('/anotaciones');
        expect(el.querySelector('app-shell main app-bandeja-anotaciones')).not.toBeNull();
        expect(document.title).toBe('Anotaciones · SIGE Escolar');
      });
    }

    for (const rol of ['DOCENTE', 'APODERADO', 'ESTUDIANTE', 'ADMINISTRATIVO']) {
      it(`${rol} es redirigido a /sin-permiso`, async () => {
        localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 3, rol }]));
        TestBed.inject(AuthService).restaurar();
        await RouterTestingHarness.create('/anotaciones');
        expect(TestBed.inject(Router).url).toBe('/sin-permiso');
      });
    }

    for (const rol of ['DOCENTE', 'INSPECTOR']) {
      it(`${rol} entra a /anotaciones/estudiantes dentro del marco`, async () => {
        localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 3, rol }]));
        TestBed.inject(AuthService).restaurar();
        const harness = await RouterTestingHarness.create('/anotaciones/estudiantes');
        const el = harness.fixture.nativeElement as HTMLElement;

        expect(TestBed.inject(Router).url).toBe('/anotaciones/estudiantes');
        expect(el.querySelector('app-shell main app-historial-estudiante')).not.toBeNull();
        expect(document.title).toBe('Historial de anotaciones · SIGE Escolar');
      });
    }

    for (const rol of ['DOCENTE', 'INSPECTOR']) {
      it(`${rol} entra a /anotaciones/nueva`, async () => {
        localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 3, rol }]));
        TestBed.inject(AuthService).restaurar();
        const harness = await RouterTestingHarness.create('/anotaciones/nueva');
        const el = harness.fixture.nativeElement as HTMLElement;

        expect(TestBed.inject(Router).url).toBe('/anotaciones/nueva');
        expect(el.querySelector('app-shell main app-nueva-anotacion')).not.toBeNull();
        expect(document.title).toBe('Nueva anotación · SIGE Escolar');
      });
    }

    for (const ruta of ['/anotaciones/estudiantes', '/anotaciones/nueva']) {
      for (const rol of ['DIRECTIVO', 'APODERADO', 'ESTUDIANTE', 'ADMINISTRATIVO']) {
        it(`${rol} es redirigido a /sin-permiso desde ${ruta}`, async () => {
          localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 3, rol }]));
          TestBed.inject(AuthService).restaurar();
          await RouterTestingHarness.create(ruta);
          expect(TestBed.inject(Router).url).toBe('/sin-permiso');
        });
      }
    }

    it('sin sesión, /anotaciones lleva a /login con retorno', async () => {
      await RouterTestingHarness.create('/anotaciones');
      expect(TestBed.inject(Router).url).toBe('/login?retorno=%2Fanotaciones');
    });
  });

  describe('evaluaciones', () => {
    afterEach(() => TestBed.inject(AuthService).cerrarSesion());

    it('DOCENTE entra a /evaluaciones dentro del marco', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 3, rol: 'DOCENTE' }]));
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/evaluaciones');
      const el = harness.fixture.nativeElement as HTMLElement;

      expect(TestBed.inject(Router).url).toBe('/evaluaciones');
      expect(el.querySelector('app-shell main app-lista-evaluaciones')).not.toBeNull();
      expect(document.title).toBe('Evaluaciones · SIGE Escolar');
    });

    it('DOCENTE entra a /evaluaciones/nueva dentro del marco', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 3, rol: 'DOCENTE' }]));
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/evaluaciones/nueva?asignacion=40&subperiodo=9');
      const el = harness.fixture.nativeElement as HTMLElement;

      expect(TestBed.inject(Router).url).toBe('/evaluaciones/nueva?asignacion=40&subperiodo=9');
      expect(el.querySelector('app-shell main app-nueva-evaluacion')).not.toBeNull();
      expect(document.title).toBe('Nueva evaluación · SIGE Escolar');
    });

    it('DOCENTE entra a /evaluaciones/{id}/calificaciones dentro del marco', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 3, rol: 'DOCENTE' }]));
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/evaluaciones/21/calificaciones');
      const el = harness.fixture.nativeElement as HTMLElement;

      expect(TestBed.inject(Router).url).toBe('/evaluaciones/21/calificaciones');
      expect(el.querySelector('app-shell main app-calificaciones-evaluacion')).not.toBeNull();
      expect(document.title).toBe('Calificaciones · SIGE Escolar');
    });

    for (const ruta of ['/evaluaciones', '/evaluaciones/nueva', '/evaluaciones/21/calificaciones']) {
      for (const rol of ['DIRECTIVO', 'INSPECTOR', 'ADMINISTRATIVO', 'APODERADO', 'ESTUDIANTE']) {
        it(`${rol} es redirigido a /sin-permiso desde ${ruta}`, async () => {
          localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 3, rol }]));
          TestBed.inject(AuthService).restaurar();
          await RouterTestingHarness.create(ruta);
          expect(TestBed.inject(Router).url).toBe('/sin-permiso');
        });
      }
    }

    it('sin sesión, /evaluaciones lleva a /login con retorno', async () => {
      await RouterTestingHarness.create('/evaluaciones');
      expect(TestBed.inject(Router).url).toBe('/login?retorno=%2Fevaluaciones');
    });
  });

  describe('páginas de sistema', () => {
    afterEach(() => TestBed.inject(AuthService).cerrarSesion());

    it('con sesión, una dirección desconocida muestra no encontrado dentro del marco', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken());
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/no-existe/de-verdad');
      const el = harness.fixture.nativeElement as HTMLElement;

      expect(TestBed.inject(Router).url).toBe('/no-existe/de-verdad');
      expect(el.querySelector('app-shell main app-no-encontrado')).not.toBeNull();
      expect(el.querySelector('h1')!.textContent).toBe('No encontramos esa página');
      expect(el.textContent).toContain('Puede que la dirección esté mal escrita o que la página ya no exista.');
      expect(document.title).toBe('Página no encontrada · SIGE Escolar');
    });

    it('sin sesión, una dirección desconocida lleva a /login con retorno', async () => {
      await RouterTestingHarness.create('/no-existe');
      expect(TestBed.inject(Router).url).toBe('/login?retorno=%2Fno-existe');
    });

    it('Volver al inicio lleva al inicio del rol activo', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 9, rol: 'APODERADO' }]));
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/sin-permiso');
      const enlace = (harness.fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
        'app-sin-permiso a',
      )!;

      expect(enlace.textContent!.trim()).toBe('Volver al inicio');
      enlace.click();
      responderNombre();
      await harness.fixture.whenStable();
      expect(TestBed.inject(Router).url).toBe('/apoderado');
    });

    it('Ir al inicio lleva al inicio del rol activo', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken([{ personaRolId: 4, rol: 'INSPECTOR' }]));
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/no-existe');
      const enlace = (harness.fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
        'app-no-encontrado a',
      )!;

      expect(enlace.textContent!.trim()).toBe('Ir al inicio');
      enlace.click();
      responderNombre();
      await harness.fixture.whenStable();
      expect(TestBed.inject(Router).url).toBe('/inspector');
    });

    it('los iconos son decorativos: candado en sin permiso y lupa en no encontrado', async () => {
      localStorage.setItem('sige:sesion:v1', crearToken());
      TestBed.inject(AuthService).restaurar();
      const harness = await RouterTestingHarness.create('/sin-permiso');
      const el = harness.fixture.nativeElement as HTMLElement;
      let icono = el.querySelector<HTMLElement>('app-sin-permiso .icono')!;
      expect(icono.getAttribute('aria-hidden')).toBe('true');
      expect(icono.style.getPropertyValue('--icono')).toContain('/iconos-ui/lock.svg');

      await harness.navigateByUrl('/no-existe');
      icono = el.querySelector<HTMLElement>('app-no-encontrado .icono')!;
      expect(icono.getAttribute('aria-hidden')).toBe('true');
      expect(icono.style.getPropertyValue('--icono')).toContain('/iconos-ui/search.svg');
    });
  });
});

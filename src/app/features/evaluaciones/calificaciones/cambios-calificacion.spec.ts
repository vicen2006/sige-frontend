import { MENSAJES_NOTA } from '../../../shared/nota';
import {
  armarCambios,
  bajoAprobacion,
  escribirEnFila,
  filaCambiada,
  filaPendiente,
  marcarFallida,
  marcarGuardada,
  MENSAJE_NOTA_BORRADA,
  resolverConflicto,
  restaurarFila,
  salirDeFila,
  textoCambios,
  textoEstado,
  textoResultado,
  textoRevisar,
  tomarDelServidor,
  validarFila,
} from './cambios-calificacion';
import { FilaCalificacion } from './filas-calificacion';

function fila(cambios: Partial<FilaCalificacion> = {}): FilaCalificacion {
  return {
    estudianteId: 10,
    calificacionId: 40,
    guardada: 5,
    texto: '5,0',
    estado: 'sin-cambios',
    error: null,
    ...cambios,
  };
}

describe('edición de una fila', () => {
  it('escribir otra nota deja la fila "cambiada"; volver a la guardada, "sin-cambios"', () => {
    expect(escribirEnFila(fila(), '6')).toMatchObject({ texto: '6', estado: 'cambiada' });
    expect(escribirEnFila(fila({ estado: 'cambiada', texto: '6' }), '5')).toMatchObject({ estado: 'sin-cambios' });
  });

  it('escribir no quita el error: se revisa al salir del campo', () => {
    const conError = fila({ texto: 'abc', estado: 'error', error: MENSAJES_NOTA.formato });
    expect(escribirEnFila(conError, '6')).toMatchObject({ estado: 'error', error: MENSAJES_NOTA.formato });
  });

  it('al salir normaliza a "5,0" / "5,5" y quita el error', () => {
    expect(salirDeFila(fila({ texto: ' 6 ', estado: 'cambiada' }))).toMatchObject({
      texto: '6,0',
      estado: 'cambiada',
      error: null,
    });
    expect(salirDeFila(fila({ guardada: null, calificacionId: null, texto: '5.5', error: 'x', estado: 'error' }))).toMatchObject(
      { texto: '5,5', estado: 'cambiada', error: null },
    );
    expect(salirDeFila(fila({ texto: '5' }))).toMatchObject({ texto: '5,0', estado: 'sin-cambios' });
  });

  it('al salir con una nota inválida deja el texto y muestra el error', () => {
    expect(salirDeFila(fila({ texto: '7,1' }))).toMatchObject({ texto: '7,1', estado: 'error', error: MENSAJES_NOTA.rango });
    expect(salirDeFila(fila({ texto: '' }))).toMatchObject({ estado: 'error', error: MENSAJE_NOTA_BORRADA });
  });

  it('salir de una fila recién guardada sin tocarla mantiene "Guardada"', () => {
    expect(salirDeFila(fila({ estado: 'guardada' }))).toMatchObject({ estado: 'guardada' });
  });

  it('restaurar vuelve a la nota guardada, o al campo vacío, y quita el error', () => {
    expect(restaurarFila(fila({ texto: 'abc', estado: 'error', error: 'x' }))).toMatchObject({
      texto: '5,0',
      estado: 'sin-cambios',
      error: null,
    });
    expect(restaurarFila(fila({ guardada: null, calificacionId: null, texto: '6' }))).toMatchObject({ texto: '' });
  });

  it('una fila está pendiente si cambió o tiene un error', () => {
    expect(filaPendiente(fila())).toBe(false);
    expect(filaPendiente(fila({ texto: '6' }))).toBe(true);
    expect(filaPendiente(fila({ error: 'Error del servidor' }))).toBe(true);
  });
});

describe('textos', () => {
  it('bajoAprobacion: solo notas válidas bajo 4,0', () => {
    expect(bajoAprobacion('3,9')).toBe(true);
    expect(bajoAprobacion('1')).toBe(true);
    expect(bajoAprobacion('4,0')).toBe(false);
    expect(bajoAprobacion('0,5')).toBe(false);
    expect(bajoAprobacion('abc')).toBe(false);
    expect(bajoAprobacion('')).toBe(false);
  });

  it('textoEstado: vacío, "Sin guardar", "Guardando…", "Guardada" o el error', () => {
    expect(textoEstado({ estado: 'sin-cambios', error: null })).toBe('');
    expect(textoEstado({ estado: 'cambiada', error: null })).toBe('Sin guardar');
    expect(textoEstado({ estado: 'guardando', error: null })).toBe('Guardando…');
    expect(textoEstado({ estado: 'guardada', error: null })).toBe('Guardada');
    expect(textoEstado({ estado: 'error', error: 'La nota debe estar entre 1,0 y 7,0' })).toBe(
      'La nota debe estar entre 1,0 y 7,0',
    );
  });

  it('textoCambios', () => {
    expect(textoCambios(0)).toBe('No hay cambios sin guardar');
    expect(textoCambios(1)).toBe('1 cambio sin guardar');
    expect(textoCambios(3)).toBe('3 cambios sin guardar');
  });
});

describe('filaCambiada', () => {
  it('"5" y "5,0" frente a 5.0 no son cambio', () => {
    expect(filaCambiada({ texto: '5', guardada: 5 })).toBe(false);
    expect(filaCambiada({ texto: '5,0', guardada: 5 })).toBe(false);
    expect(filaCambiada({ texto: ' 5.0 ', guardada: 5 })).toBe(false);
  });

  it('otra nota sí es cambio', () => {
    expect(filaCambiada({ texto: '5,5', guardada: 5 })).toBe(true);
  });

  it('vacío sin nota guardada no es cambio; con nota guardada sí', () => {
    expect(filaCambiada({ texto: '', guardada: null })).toBe(false);
    expect(filaCambiada({ texto: '', guardada: 5 })).toBe(true);
  });

  it('una nota escrita sin nota guardada es cambio, aunque sea inválida', () => {
    expect(filaCambiada({ texto: '6', guardada: null })).toBe(true);
    expect(filaCambiada({ texto: 'abc', guardada: null })).toBe(true);
  });
});

describe('validarFila', () => {
  it('vaciar una nota guardada es error', () => {
    expect(validarFila({ texto: '  ', guardada: 5 })).toBe(MENSAJE_NOTA_BORRADA);
  });

  it('vacío sin nota guardada es válido', () => {
    expect(validarFila({ texto: '', guardada: null })).toBeNull();
  });

  it('una nota mal escrita devuelve su mensaje', () => {
    expect(validarFila({ texto: '7,1', guardada: null })).toBe(MENSAJES_NOTA.rango);
    expect(validarFila({ texto: '5,55', guardada: 5 })).toBe(MENSAJES_NOTA.decimales);
  });

  it('una nota válida no tiene error', () => {
    expect(validarFila({ texto: '5.5', guardada: 4 })).toBeNull();
  });
});

describe('armarCambios', () => {
  it('POST para filas sin calificacionId y PATCH para las que lo tienen, solo las cambiadas', () => {
    const cambios = armarCambios(21, [
      { estudianteId: 10, calificacionId: null, guardada: null, texto: '5,5' },
      { estudianteId: 11, calificacionId: 40, guardada: 4, texto: '6' },
      { estudianteId: 12, calificacionId: 41, guardada: 5, texto: '5,0' },
      { estudianteId: 13, calificacionId: null, guardada: null, texto: '' },
    ]);

    expect(cambios).toEqual({
      tipo: 'operaciones',
      operaciones: [
        { tipo: 'crear', estudianteId: 10, datos: { evaluacionId: 21, estudianteId: 10, resultado: 5.5 } },
        { tipo: 'modificar', estudianteId: 11, calificacionId: 40, resultado: 6 },
      ],
    });
  });

  it('sin cambios no hay operaciones', () => {
    expect(
      armarCambios(21, [{ estudianteId: 10, calificacionId: 40, guardada: 5, texto: '5' }]),
    ).toEqual({ tipo: 'operaciones', operaciones: [] });
  });

  it('con alguna fila inválida no arma ninguna operación y devuelve los errores en orden', () => {
    const cambios = armarCambios(21, [
      { estudianteId: 10, calificacionId: null, guardada: null, texto: '5,5' },
      { estudianteId: 11, calificacionId: 40, guardada: 4, texto: '' },
      { estudianteId: 12, calificacionId: null, guardada: null, texto: '0,9' },
    ]);

    expect(cambios).toEqual({
      tipo: 'invalidas',
      errores: [
        { estudianteId: 11, mensaje: MENSAJE_NOTA_BORRADA },
        { estudianteId: 12, mensaje: MENSAJES_NOTA.rango },
      ],
    });
  });
});

describe('resultado del guardado', () => {
  it('textoRevisar', () => {
    expect(textoRevisar(1)).toBe('Revisa 1 nota antes de guardar');
    expect(textoRevisar(2)).toBe('Revisa 2 notas antes de guardar');
  });

  it('textoResultado', () => {
    expect(textoResultado(38, 0)).toBe('Se guardaron 38 notas');
    expect(textoResultado(38, 2)).toBe('Se guardaron 38 notas. 2 no se pudieron guardar.');
    expect(textoResultado(1, 1)).toBe('Se guardó 1 nota. 1 no se pudo guardar.');
    expect(textoResultado(0, 1)).toBe('No se pudo guardar la nota.');
    expect(textoResultado(0, 3)).toBe('No se pudieron guardar las 3 notas.');
  });

  it('marcarGuardada deja lo escrito como guardado', () => {
    expect(marcarGuardada(fila({ calificacionId: null, guardada: null, texto: '6,0', estado: 'guardando' }), 77, 6)).toEqual(
      fila({ calificacionId: 77, guardada: 6, texto: '6,0', estado: 'guardada', error: null }),
    );
  });

  it('marcarFallida conserva lo escrito y muestra el mensaje', () => {
    expect(marcarFallida(fila({ texto: '6,0', estado: 'guardando' }), 'Algo salió mal')).toMatchObject({
      texto: '6,0',
      estado: 'error',
      error: 'Algo salió mal',
    });
  });

  it('resolverConflicto toma la nota del servidor y conserva lo escrito como cambio', () => {
    const resuelta = resolverConflicto(fila({ calificacionId: null, guardada: null, texto: '6,0' }), {
      id: 90,
      evaluacionId: 21,
      estudianteId: 10,
      resultado: 5,
    });
    expect(resuelta).toMatchObject({
      calificacionId: 90,
      guardada: 5,
      texto: '6,0',
      error: 'Este estudiante ya tenía nota (5,0). Guarda de nuevo para reemplazarla.',
    });
    // El siguiente "Guardar" la modifica.
    const cambios = armarCambios(21, [salirDeFila(resuelta)]);
    expect(cambios).toEqual({
      tipo: 'operaciones',
      operaciones: [{ tipo: 'modificar', estudianteId: 10, calificacionId: 90, resultado: 6 }],
    });
  });

  it('tomarDelServidor actualiza id y nota sin tocar lo escrito', () => {
    const conError = fila({ calificacionId: null, guardada: null, texto: '6,0', estado: 'error', error: 'x' });
    expect(tomarDelServidor(conError, { id: 5, evaluacionId: 21, estudianteId: 10, resultado: 4 })).toEqual({
      ...conError,
      calificacionId: 5,
      guardada: 4,
    });
    expect(tomarDelServidor(conError, undefined)).toBe(conError);
  });
});

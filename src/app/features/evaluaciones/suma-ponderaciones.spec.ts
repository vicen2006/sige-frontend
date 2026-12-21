import { porcentaje, sumaPonderaciones, textoSuma } from './suma-ponderaciones';

/** Los textos usan espacio duro entre el número y "%"; aquí se normaliza para leerlos fácil. */
function normal(texto: string): string {
  return texto.replace(/ /g, ' ');
}

describe('porcentaje', () => {
  it('30 → "30 %" con espacio duro', () => {
    expect(porcentaje(30)).toBe('30 %');
  });
});

describe('sumaPonderaciones', () => {
  it('suma las ponderaciones', () => {
    expect(sumaPonderaciones([{ ponderacion: 30 }, { ponderacion: 20 }, { ponderacion: 30 }])).toBe(80);
  });

  it('sin evaluaciones es 0', () => {
    expect(sumaPonderaciones([])).toBe(0);
  });
});

describe('textoSuma', () => {
  it('menor que 100: cuánto falta', () => {
    expect(normal(textoSuma(80))).toBe('Faltan 20 % para llegar a 100 %');
    expect(normal(textoSuma(0))).toBe('Faltan 100 % para llegar a 100 %');
  });

  it('igual a 100', () => {
    expect(normal(textoSuma(100))).toBe('Las ponderaciones suman 100 %');
  });

  it('mayor que 100: por cuánto se pasa', () => {
    expect(normal(textoSuma(110))).toBe('Supera el 100 % por 10');
  });
});

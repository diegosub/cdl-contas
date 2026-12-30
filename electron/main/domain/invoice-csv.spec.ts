import { describe, expect, it } from 'vitest';
import { parseBrAmount, parseInvoiceCsv, validateCsvRows } from './invoice-csv';

describe('invoice-csv', () => {
  it('parses semicolon file with header', () => {
    const csv = `data;descricao;categoria;valor
2026-11-01;Mercado;Alimentação;229,01
`;
    const { raw, errors } = parseInvoiceCsv(csv);
    expect(errors).toHaveLength(0);
    expect(raw).toHaveLength(1);
    expect(raw[0].descricao).toBe('Mercado');
  });

  it('parseBrAmount accepts negatives and rejects zero via validate', () => {
    expect(parseBrAmount('-10,5')).toBe(-10.5);
    expect(parseBrAmount('0')).toBe(0);
    const { errors } = validateCsvRows(
      [
        {
          line: 2,
          data: '2026-11-05',
          descricao: 'x',
          categoria: 'y',
          valor: '0',
        },
      ],
      '2026-11-01',
      '2026-11-30',
    );
    expect(errors.some((e) => /zero/i.test(e.message))).toBe(true);
  });

  it('blocks dates outside invoice period', () => {
    const { errors } = validateCsvRows(
      [
        {
          line: 2,
          data: '2026-10-01',
          descricao: 'x',
          categoria: 'y',
          valor: '10,00',
        },
      ],
      '2026-11-01',
      '2026-11-30',
    );
    expect(errors.length).toBeGreaterThan(0);
  });
});
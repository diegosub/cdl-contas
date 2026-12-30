import type { InvoiceImportError } from '../../../shared/models';

export type RawCsvRow = {
  line: number;
  data: string;
  descricao: string;
  categoria: string;
  valor: string;
};

export type ParsedCsvLine = {
  line: number;
  date: string;
  description: string;
  categoryName: string;
  amount: number;
};

const HEADER_KEYS = ['data', 'descricao', 'categoria', 'valor'] as const;
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Parse semicolon CSV with header row `data;descricao;categoria;valor`. */
export function parseInvoiceCsv(text: string): { raw: RawCsvRow[]; errors: InvoiceImportError[] } {
  const errors: InvoiceImportError[] = [];
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    errors.push({ line: 0, message: 'Arquivo vazio' });
    return { raw: [], errors };
  }

  const lines = trimmed.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length < 2) {
    errors.push({ line: 0, message: 'O CSV deve conter cabeçalho e ao menos uma linha de dados' });
    return { raw: [], errors };
  }

  const headerCells = splitSemicolonLine(lines[0]);
  const headerMap = mapHeader(headerCells);
  if (!headerMap) {
    errors.push({
      line: 1,
      message: 'Cabeçalho inválido; esperado: data;descricao;categoria;valor',
    });
    return { raw: [], errors };
  }

  const raw: RawCsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const lineNo = i + 1;
    const cells = splitSemicolonLine(lines[i]);
    raw.push({
      line: lineNo,
      data: (cells[headerMap.data] ?? '').trim(),
      descricao: (cells[headerMap.descricao] ?? '').trim(),
      categoria: (cells[headerMap.categoria] ?? '').trim(),
      valor: (cells[headerMap.valor] ?? '').trim(),
    });
  }
  return { raw, errors };
}

export function validateCsvRows(
  raw: RawCsvRow[],
  periodStart: string,
  periodEnd: string,
): { rows: ParsedCsvLine[]; errors: InvoiceImportError[] } {
  const errors: InvoiceImportError[] = [];
  const rows: ParsedCsvLine[] = [];

  for (const row of raw) {
    const lineErrors: string[] = [];

    if (!row.data) lineErrors.push('data é obrigatória');
    else if (!DATE_RE.test(row.data)) lineErrors.push('data deve estar no formato AAAA-MM-DD');

    if (!row.descricao) lineErrors.push('descricao é obrigatória');
    if (!row.categoria) lineErrors.push('categoria é obrigatória');

    let amount: number | null = null;
    if (!row.valor) {
      lineErrors.push('valor é obrigatório');
    } else {
      const parsed = parseBrAmount(row.valor);
      if (parsed === null) lineErrors.push('valor inválido (use formato 229,01)');
      else if (parsed === 0) lineErrors.push('valor não pode ser zero');
      else amount = parsed;
    }

    if (row.data && DATE_RE.test(row.data)) {
      if (row.data < periodStart || row.data > periodEnd) {
        lineErrors.push(
          `data ${row.data} está fora do período da fatura (${periodStart} a ${periodEnd})`,
        );
      }
    }

    if (lineErrors.length > 0) {
      for (const msg of lineErrors) {
        errors.push({ line: row.line, message: msg });
      }
      continue;
    }

    rows.push({
      line: row.line,
      date: row.data,
      description: row.descricao,
      categoryName: row.categoria,
      amount: amount!,
    });
  }

  return { rows, errors };
}

function mapHeader(cells: string[]): Record<(typeof HEADER_KEYS)[number], number> | null {
  const normalized = cells.map((c) => c.trim().toLowerCase());
  const map = {} as Record<(typeof HEADER_KEYS)[number], number>;
  for (const key of HEADER_KEYS) {
    const idx = normalized.indexOf(key);
    if (idx < 0) return null;
    map[key] = idx;
  }
  return map;
}

function splitSemicolonLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === ';' && !inQuotes) {
      out.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}

/** Brazilian decimal: optional minus, digits, comma, 1–2 fraction digits. */
export function parseBrAmount(raw: string): number | null {
  const s = raw.trim().replace(/\s/g, '');
  if (!/^-?\d+(,\d{1,2})?$/.test(s)) return null;
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  const normalized = body.replace(',', '.');
  const n = Number(normalized);
  if (!Number.isFinite(n)) return null;
  return neg ? -n : n;
}
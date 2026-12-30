import { v4 as uuidv4 } from 'uuid';
import type { UnimedReceiptReport, UnimedReceiptStatus } from '../../../shared/models';
import type { DatabaseGateway } from '../db/database-gateway';
import { DomainError } from '../domain/errors';
import { formatYearMonth } from '../domain/month-attribution';

type UnimedReceiptRow = {
  id: string;
  yearMonth: string;
  status: UnimedReceiptStatus;
  informedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function currentYearMonth(now: Date): string {
  return formatYearMonth(now.getFullYear(), now.getMonth() + 1);
}

function mapRow(row: UnimedReceiptRow): UnimedReceiptReport {
  return {
    id: row.id,
    yearMonth: row.yearMonth,
    status: row.status,
    informedAt: row.informedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class UnimedReceiptService {
  constructor(private readonly db: DatabaseGateway) {}

  ensure(now: Date = new Date()): UnimedReceiptReport {
    const yearMonth = currentYearMonth(now);
    const iso = now.toISOString();

    this.db.transaction(() => {
      this.db
        .getDb()
        .prepare(
          `UPDATE unimed_receipt_reports
           SET status = 'not_informed', updatedAt = ?
           WHERE status = 'pending' AND yearMonth < ?`,
        )
        .run(iso, yearMonth);

      const existing = this.getByYearMonth(yearMonth);
      if (existing) return;

      const id = uuidv4();
      this.db
        .getDb()
        .prepare(
          `INSERT INTO unimed_receipt_reports
            (id, yearMonth, status, informedAt, createdAt, updatedAt)
           VALUES (?, ?, 'pending', NULL, ?, ?)`,
        )
        .run(id, yearMonth, iso, iso);
    });

    const current = this.getByYearMonth(yearMonth);
    if (!current) {
      throw new Error(`UnimedReceiptService.ensure: missing row for ${yearMonth}`);
    }
    return current;
  }

  list(): UnimedReceiptReport[] {
    const rows = this.db
      .getDb()
      .prepare(
        `SELECT id, yearMonth, status, informedAt, createdAt, updatedAt
         FROM unimed_receipt_reports
         ORDER BY yearMonth DESC`,
      )
      .all() as UnimedReceiptRow[];
    return rows.map(mapRow);
  }

  inform(id: string, now: Date = new Date()): UnimedReceiptReport {
    const existing = this.requireById(id);
    if (existing.status === 'informed') {
      return existing;
    }

    const iso = now.toISOString();
    this.db
      .getDb()
      .prepare(
        `UPDATE unimed_receipt_reports
         SET status = 'informed', informedAt = ?, updatedAt = ?
         WHERE id = ?`,
      )
      .run(iso, iso, id);

    return this.requireById(id);
  }

  undo(id: string, now: Date = new Date()): UnimedReceiptReport {
    const existing = this.requireById(id);
    const status: UnimedReceiptStatus =
      existing.yearMonth === currentYearMonth(now) ? 'pending' : 'not_informed';
    const iso = now.toISOString();
    this.db
      .getDb()
      .prepare(
        `UPDATE unimed_receipt_reports
         SET status = ?, informedAt = NULL, updatedAt = ?
         WHERE id = ?`,
      )
      .run(status, iso, id);

    return this.requireById(id);
  }

  private requireById(id: string): UnimedReceiptReport {
    const row = this.db
      .getDb()
      .prepare(
        `SELECT id, yearMonth, status, informedAt, createdAt, updatedAt
         FROM unimed_receipt_reports WHERE id = ?`,
      )
      .get(id) as UnimedReceiptRow | undefined;
    if (!row) {
      throw new DomainError('UNIMED_NOT_FOUND', `Informe Unimed não encontrado: ${id}`);
    }
    return mapRow(row);
  }

  private getByYearMonth(yearMonth: string): UnimedReceiptReport | null {
    const row = this.db
      .getDb()
      .prepare(
        `SELECT id, yearMonth, status, informedAt, createdAt, updatedAt
         FROM unimed_receipt_reports WHERE yearMonth = ?`,
      )
      .get(yearMonth) as UnimedReceiptRow | undefined;
    return row ? mapRow(row) : null;
  }
}

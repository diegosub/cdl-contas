import { v4 as uuidv4 } from 'uuid';
import type { CardCreateInput, CardUpdateInput } from '../../../shared/ipc/contracts';
import type { Card } from '../../../shared/models';
import { DomainError } from '../domain/errors';
import { currentOpenCycle } from '../domain/invoice-cycle';
import type { DatabaseGateway } from '../db/database-gateway';

type CardRow = {
  id: string;
  name: string;
  invoiceLimit: number;
  dueDay: number;
  closingDay: number;
  spentAmount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

function mapRow(row: CardRow): Card {
  return {
    id: row.id,
    name: row.name,
    invoiceLimit: row.invoiceLimit,
    dueDay: row.dueDay,
    closingDay: row.closingDay,
    spentAmount: row.spentAmount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function assertDayInRange(field: 'dueDay' | 'closingDay', value: number): void {
  if (!Number.isInteger(value) || value < 1 || value > 31) {
    throw new DomainError(
      'VALIDATION_CARD_DAY',
      `${field} must be an integer between 1 and 31`,
    );
  }
}

export class CardService {
  constructor(private readonly db: DatabaseGateway) {}

  list(): Card[] {
    const rows = this.db
      .getDb()
      .prepare(
        `SELECT id, name, invoiceLimit, dueDay, closingDay, spentAmount, createdAt, updatedAt, deletedAt
         FROM cards WHERE deletedAt IS NULL ORDER BY name COLLATE NOCASE`,
      )
      .all() as CardRow[];
    return rows.map(mapRow);
  }

  getById(id: string, opts?: { includeDeleted?: boolean }): Card | null {
    const includeDeleted = opts?.includeDeleted === true;
    const row = (
      includeDeleted
        ? this.db
            .getDb()
            .prepare(
              `SELECT id, name, invoiceLimit, dueDay, closingDay, spentAmount, createdAt, updatedAt, deletedAt
               FROM cards WHERE id = ?`,
            )
            .get(id)
        : this.db
            .getDb()
            .prepare(
              `SELECT id, name, invoiceLimit, dueDay, closingDay, spentAmount, createdAt, updatedAt, deletedAt
               FROM cards WHERE id = ? AND deletedAt IS NULL`,
            )
            .get(id)
    ) as CardRow | undefined;
    return row ? mapRow(row) : null;
  }

  create(input: CardCreateInput): Card {
    assertDayInRange('dueDay', input.dueDay);
    assertDayInRange('closingDay', input.closingDay);
    const now = new Date().toISOString();
    const id = uuidv4();
    this.db
      .getDb()
      .prepare(
        `INSERT INTO cards
         (id, name, invoiceLimit, dueDay, closingDay, spentAmount, createdAt, updatedAt, deletedAt)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, NULL)`,
      )
      .run(id, input.name, input.invoiceLimit, input.dueDay, input.closingDay, now, now);
    return this.getById(id)!;
  }

  update(id: string, input: CardUpdateInput): Card {
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`Card not found: ${id}`);
    }
    const dueDay = input.dueDay ?? existing.dueDay;
    const closingDay = input.closingDay ?? existing.closingDay;
    assertDayInRange('dueDay', dueDay);
    assertDayInRange('closingDay', closingDay);
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(
        `UPDATE cards SET name = ?, invoiceLimit = ?, dueDay = ?, closingDay = ?, updatedAt = ?
         WHERE id = ? AND deletedAt IS NULL`,
      )
      .run(
        input.name ?? existing.name,
        input.invoiceLimit ?? existing.invoiceLimit,
        dueDay,
        closingDay,
        now,
        id,
      );
    return this.getById(id)!;
  }

  delete(id: string): void {
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`Card not found: ${id}`);
    }
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(`UPDATE cards SET deletedAt = ?, updatedAt = ? WHERE id = ? AND deletedAt IS NULL`)
      .run(now, now, id);
  }

  /**
   * Sum card expenses in the current open invoice cycle and persist spentAmount.
   * `asOf` is injectable for tests; production callers omit it (uses now).
   */
  recalculateSpentAmount(cardId: string, asOf: Date = new Date()): number {
    const card = this.getById(cardId, { includeDeleted: true });
    if (!card) {
      throw new Error(`Card not found: ${cardId}`);
    }

    const cycle = currentOpenCycle(asOf, card.closingDay);
    const start = toDateString(cycle.start);
    const end = toDateString(cycle.end);

    const row = this.db
      .getDb()
      .prepare(
        `SELECT COALESCE(SUM(amount), 0) AS total
         FROM expenses
         WHERE type = 'card' AND cardId = ? AND date >= ? AND date <= ?`,
      )
      .get(cardId, start, end) as { total: number };

    const spentAmount = row.total;
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(`UPDATE cards SET spentAmount = ?, updatedAt = ? WHERE id = ?`)
      .run(spentAmount, now, cardId);

    return spentAmount;
  }
}

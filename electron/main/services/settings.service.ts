import type { SettingsUpdateInput } from '../../../shared/ipc/contracts';
import type { Settings } from '../../../shared/models';
import type { DatabaseGateway } from '../db/database-gateway';

const KEYS = ['spendingLimit', 'income', 'dueAlertDays'] as const;

const DEFAULTS: Settings = {
  spendingLimit: 0,
  income: 0,
  dueAlertDays: 3,
};

function parseNumber(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export class SettingsService {
  constructor(private readonly db: DatabaseGateway) {}

  get(): Settings {
    const rows = this.db
      .getDb()
      .prepare(`SELECT key, value FROM settings WHERE key IN (?, ?, ?)`)
      .all(...KEYS) as { key: string; value: string }[];

    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      spendingLimit: parseNumber(map.get('spendingLimit'), DEFAULTS.spendingLimit),
      income: parseNumber(map.get('income'), DEFAULTS.income),
      dueAlertDays: parseNumber(map.get('dueAlertDays'), DEFAULTS.dueAlertDays),
    };
  }

  update(partial: SettingsUpdateInput): Settings {
    this.validate(partial);

    const upsert = this.db
      .getDb()
      .prepare(
        `INSERT INTO settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      );

    this.db.transaction(() => {
      if (partial.spendingLimit !== undefined) {
        upsert.run('spendingLimit', String(partial.spendingLimit));
      }
      if (partial.income !== undefined) {
        upsert.run('income', String(partial.income));
      }
      if (partial.dueAlertDays !== undefined) {
        upsert.run('dueAlertDays', String(partial.dueAlertDays));
      }
    });

    return this.get();
  }

  private validate(partial: SettingsUpdateInput): void {
    if (partial.spendingLimit !== undefined) {
      if (!(partial.spendingLimit >= 0) || !Number.isFinite(partial.spendingLimit)) {
        throw new Error('VALIDATION_SETTINGS: o limite de gastos (spendingLimit) deve ser >= 0');
      }
    }
    if (partial.income !== undefined) {
      if (!(partial.income >= 0) || !Number.isFinite(partial.income)) {
        throw new Error('VALIDATION_SETTINGS: a renda (income) deve ser >= 0');
      }
    }
    if (partial.dueAlertDays !== undefined) {
      const d = partial.dueAlertDays;
      if (!Number.isInteger(d) || d < 0) {
        throw new Error(
          'VALIDATION_SETTINGS: dueAlertDays deve ser um inteiro >= 0',
        );
      }
    }
  }
}

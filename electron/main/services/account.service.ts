import { v4 as uuidv4 } from 'uuid';
import type { AccountCreateInput, AccountUpdateInput } from '../../../shared/ipc/contracts';
import type { Account, LedgerEntry } from '../../../shared/models';
import type { DatabaseGateway } from '../db/database-gateway';

type AccountRow = {
  id: string;
  name: string;
  balance: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

type LedgerRow = {
  id: string;
  accountId: string;
  expenseId: string | null;
  invoiceId: string | null;
  description: string;
  amount: number;
  entryDate: string;
  direction: 'in' | 'out';
};

function mapAccount(row: AccountRow): Account {
  return {
    id: row.id,
    name: row.name,
    balance: row.balance,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

function mapLedger(row: LedgerRow): LedgerEntry {
  return {
    id: row.id,
    accountId: row.accountId,
    expenseId: row.expenseId,
    invoiceId: row.invoiceId ?? null,
    description: row.description,
    amount: row.amount,
    entryDate: row.entryDate,
    direction: row.direction,
  };
}

export type ApplyExpensePaymentInput = {
  accountId: string;
  expenseId: string;
  amount: number;
  description: string;
  entryDate: string;
};

export type ReverseExpensePaymentInput = {
  accountId: string;
  expenseId: string;
};

export type ApplyInvoicePaymentInput = {
  accountId: string;
  invoiceId: string;
  amount: number;
  description: string;
  entryDate: string;
};

export type ReverseInvoicePaymentInput = {
  invoiceId: string;
};

export class AccountService {
  constructor(private readonly db: DatabaseGateway) {}

  list(): Account[] {
    const rows = this.db
      .getDb()
      .prepare(
        `SELECT id, name, balance, createdAt, updatedAt, deletedAt
         FROM accounts WHERE deletedAt IS NULL ORDER BY name COLLATE NOCASE`,
      )
      .all() as AccountRow[];
    return rows.map(mapAccount);
  }

  getById(id: string, opts?: { includeDeleted?: boolean }): Account | null {
    const includeDeleted = opts?.includeDeleted === true;
    const row = (
      includeDeleted
        ? this.db
            .getDb()
            .prepare(
              `SELECT id, name, balance, createdAt, updatedAt, deletedAt FROM accounts WHERE id = ?`,
            )
            .get(id)
        : this.db
            .getDb()
            .prepare(
              `SELECT id, name, balance, createdAt, updatedAt, deletedAt
               FROM accounts WHERE id = ? AND deletedAt IS NULL`,
            )
            .get(id)
    ) as AccountRow | undefined;
    return row ? mapAccount(row) : null;
  }

  create(input: AccountCreateInput): Account {
    const now = new Date().toISOString();
    const id = uuidv4();
    const balance = input.balance;

    this.db.transaction(() => {
      this.db
        .getDb()
        .prepare(
          `INSERT INTO accounts (id, name, balance, createdAt, updatedAt, deletedAt)
           VALUES (?, ?, ?, ?, ?, NULL)`,
        )
        .run(id, input.name, balance, now, now);

      if (balance !== 0) {
        const entryDate = now.slice(0, 10);
        this.db
          .getDb()
          .prepare(
            `INSERT INTO account_ledger
             (id, accountId, expenseId, description, amount, entryDate, direction)
             VALUES (?, ?, NULL, ?, ?, ?, 'in')`,
          )
          .run(uuidv4(), id, 'Saldo de abertura', Math.abs(balance), entryDate);
      }
    });

    return this.getById(id)!;
  }

  update(id: string, input: AccountUpdateInput): Account {
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`Account not found: ${id}`);
    }
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(`UPDATE accounts SET name = ?, updatedAt = ? WHERE id = ? AND deletedAt IS NULL`)
      .run(input.name, now, id);
    return this.getById(id)!;
  }

  delete(id: string): void {
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`Account not found: ${id}`);
    }
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(`UPDATE accounts SET deletedAt = ?, updatedAt = ? WHERE id = ? AND deletedAt IS NULL`)
      .run(now, now, id);
  }

  getLedger(accountId: string): LedgerEntry[] {
    const rows = this.db
      .getDb()
      .prepare(
        `SELECT id, accountId, expenseId, invoiceId, description, amount, entryDate, direction
         FROM account_ledger
         WHERE accountId = ?
         ORDER BY entryDate ASC, id ASC`,
      )
      .all(accountId) as LedgerRow[];
    return rows.map(mapLedger);
  }

  /** Debit account and write ledger `out` for a paid simple expense. Caller owns the transaction. */
  applyExpensePayment(input: ApplyExpensePaymentInput): void {
    const account = this.getById(input.accountId, { includeDeleted: true });
    if (!account) {
      throw new Error(`Account not found: ${input.accountId}`);
    }
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(`UPDATE accounts SET balance = balance - ?, updatedAt = ? WHERE id = ?`)
      .run(input.amount, now, input.accountId);
    this.db
      .getDb()
      .prepare(
        `INSERT INTO account_ledger
         (id, accountId, expenseId, description, amount, entryDate, direction)
         VALUES (?, ?, ?, ?, ?, ?, 'out')`,
      )
      .run(
        uuidv4(),
        input.accountId,
        input.expenseId,
        input.description,
        input.amount,
        input.entryDate,
      );
  }

  /** Remove expense ledger `out` and credit balance. Caller owns the transaction. */
  reverseExpensePayment(input: ReverseExpensePaymentInput): void {
    const row = this.db
      .getDb()
      .prepare(
        `SELECT id, amount FROM account_ledger
         WHERE accountId = ? AND expenseId = ? AND direction = 'out'`,
      )
      .get(input.accountId, input.expenseId) as { id: string; amount: number } | undefined;

    if (!row) {
      return;
    }

    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(`UPDATE accounts SET balance = balance + ?, updatedAt = ? WHERE id = ?`)
      .run(row.amount, now, input.accountId);
    this.db.getDb().prepare(`DELETE FROM account_ledger WHERE id = ?`).run(row.id);
  }

  /**
   * Debit account and write ledger `out` linked to invoiceId.
   * Requires balance >= amount; throws without side effects if insufficient.
   * Caller owns the transaction.
   */
  applyInvoicePayment(input: ApplyInvoicePaymentInput): void {
    const account = this.getById(input.accountId, { includeDeleted: true });
    if (!account) {
      throw new Error(`Account not found: ${input.accountId}`);
    }
    if (account.balance < input.amount) {
      throw new Error('INVOICE_INSUFFICIENT_BALANCE: account balance is insufficient');
    }
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(`UPDATE accounts SET balance = balance - ?, updatedAt = ? WHERE id = ?`)
      .run(input.amount, now, input.accountId);
    this.db
      .getDb()
      .prepare(
        `INSERT INTO account_ledger
         (id, accountId, expenseId, invoiceId, description, amount, entryDate, direction)
         VALUES (?, ?, NULL, ?, ?, ?, ?, 'out')`,
      )
      .run(
        uuidv4(),
        input.accountId,
        input.invoiceId,
        input.description,
        input.amount,
        input.entryDate,
      );
  }

  /**
   * Remove invoice ledger `out` by invoiceId and credit the account.
   * Safe no-op if no matching entry. Caller owns the transaction.
   */
  reverseInvoicePayment(input: ReverseInvoicePaymentInput): void {
    const row = this.db
      .getDb()
      .prepare(
        `SELECT id, accountId, amount FROM account_ledger
         WHERE invoiceId = ? AND direction = 'out'`,
      )
      .get(input.invoiceId) as { id: string; accountId: string; amount: number } | undefined;

    if (!row) {
      return;
    }

    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(`UPDATE accounts SET balance = balance + ?, updatedAt = ? WHERE id = ?`)
      .run(row.amount, now, row.accountId);
    this.db.getDb().prepare(`DELETE FROM account_ledger WHERE id = ?`).run(row.id);
  }
}

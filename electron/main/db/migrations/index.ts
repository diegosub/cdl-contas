import type Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

type Migration = {
  version: number;
  name: string;
  up: (db: Database.Database) => void;
};

const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial_schema_and_seed',
    up: (db) => {
      db.exec(`
        CREATE TABLE users (
          id TEXT PRIMARY KEY NOT NULL,
          username TEXT NOT NULL UNIQUE,
          password TEXT NOT NULL,
          createdAt TEXT NOT NULL
        );

        CREATE TABLE categories (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          color TEXT,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL,
          deletedAt TEXT
        );

        CREATE TABLE accounts (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          balance REAL NOT NULL DEFAULT 0,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL,
          deletedAt TEXT
        );

        CREATE TABLE account_ledger (
          id TEXT PRIMARY KEY NOT NULL,
          accountId TEXT NOT NULL,
          expenseId TEXT,
          description TEXT NOT NULL,
          amount REAL NOT NULL,
          entryDate TEXT NOT NULL,
          direction TEXT NOT NULL CHECK (direction IN ('in', 'out')),
          FOREIGN KEY (accountId) REFERENCES accounts(id)
        );

        CREATE TABLE cards (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          invoiceLimit REAL NOT NULL,
          dueDay INTEGER NOT NULL,
          closingDay INTEGER NOT NULL,
          spentAmount REAL NOT NULL DEFAULT 0,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL,
          deletedAt TEXT
        );

        CREATE TABLE card_invoices (
          id TEXT PRIMARY KEY NOT NULL,
          cardId TEXT NOT NULL,
          yearMonth TEXT NOT NULL,
          total REAL NOT NULL DEFAULT 0,
          paid INTEGER NOT NULL DEFAULT 0,
          paidAt TEXT,
          accountId TEXT,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL,
          UNIQUE (cardId, yearMonth),
          FOREIGN KEY (cardId) REFERENCES cards(id),
          FOREIGN KEY (accountId) REFERENCES accounts(id)
        );

        CREATE TABLE expenses (
          id TEXT PRIMARY KEY NOT NULL,
          date TEXT NOT NULL,
          categoryId TEXT NOT NULL,
          description TEXT NOT NULL,
          amount REAL NOT NULL,
          recurring INTEGER NOT NULL DEFAULT 0,
          paid INTEGER NOT NULL DEFAULT 0,
          type TEXT NOT NULL CHECK (type IN ('simple', 'card')),
          cardId TEXT,
          accountId TEXT,
          recurrenceRule TEXT,
          parentExpenseId TEXT,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL,
          FOREIGN KEY (categoryId) REFERENCES categories(id),
          FOREIGN KEY (cardId) REFERENCES cards(id),
          FOREIGN KEY (accountId) REFERENCES accounts(id),
          FOREIGN KEY (parentExpenseId) REFERENCES expenses(id)
        );

        CREATE TABLE settings (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );

        CREATE INDEX idx_expenses_date ON expenses(date);
        CREATE INDEX idx_expenses_cardId ON expenses(cardId);
        CREATE INDEX idx_expenses_categoryId ON expenses(categoryId);
        CREATE INDEX idx_expenses_type ON expenses(type);
        CREATE INDEX idx_expenses_paid ON expenses(paid);
        CREATE INDEX idx_account_ledger_account_date ON account_ledger(accountId, entryDate);
        CREATE INDEX idx_card_invoices_card_month ON card_invoices(cardId, yearMonth);
        CREATE INDEX idx_card_invoices_paid ON card_invoices(paid);
        CREATE INDEX idx_categories_deletedAt ON categories(deletedAt);
        CREATE INDEX idx_accounts_deletedAt ON accounts(deletedAt);
        CREATE INDEX idx_cards_deletedAt ON cards(deletedAt);
      `);

      const now = new Date().toISOString();
      const adminId = uuidv4();
      db.prepare(
        `INSERT INTO users (id, username, password, createdAt) VALUES (?, ?, ?, ?)`,
      ).run(adminId, 'admin', '123', now);

      const settings = db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)`);
      settings.run('dueAlertDays', '3');
      settings.run('spendingLimit', '0');
      settings.run('income', '0');
    },
  },
  {
    version: 2,
    name: 'account_ledger_invoice_id',
    up: (db) => {
      db.exec(`
        ALTER TABLE account_ledger ADD COLUMN invoiceId TEXT;
        CREATE INDEX idx_account_ledger_invoiceId ON account_ledger(invoiceId);
      `);
    },
  },
  {
    version: 3,
    name: 'remove_accounts_add_card_color',
    up: (db) => {
      // foreign_keys must be OFF before the surrounding transaction starts
      // (see applyMigrations). Rebuild tables without account FKs and add card.color.
      db.exec(`
        CREATE TABLE cards_new (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          invoiceLimit REAL NOT NULL,
          dueDay INTEGER NOT NULL,
          closingDay INTEGER NOT NULL,
          spentAmount REAL NOT NULL DEFAULT 0,
          color TEXT,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL,
          deletedAt TEXT
        );
        INSERT INTO cards_new
          (id, name, invoiceLimit, dueDay, closingDay, spentAmount, color, createdAt, updatedAt, deletedAt)
        SELECT id, name, invoiceLimit, dueDay, closingDay, spentAmount, NULL, createdAt, updatedAt, deletedAt
        FROM cards;
        DROP TABLE cards;
        ALTER TABLE cards_new RENAME TO cards;

        CREATE TABLE card_invoices_new (
          id TEXT PRIMARY KEY NOT NULL,
          cardId TEXT NOT NULL,
          yearMonth TEXT NOT NULL,
          total REAL NOT NULL DEFAULT 0,
          paid INTEGER NOT NULL DEFAULT 0,
          paidAt TEXT,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL,
          UNIQUE (cardId, yearMonth),
          FOREIGN KEY (cardId) REFERENCES cards(id)
        );
        INSERT INTO card_invoices_new
          (id, cardId, yearMonth, total, paid, paidAt, createdAt, updatedAt)
        SELECT id, cardId, yearMonth, total, paid, paidAt, createdAt, updatedAt
        FROM card_invoices;
        DROP TABLE card_invoices;
        ALTER TABLE card_invoices_new RENAME TO card_invoices;

        CREATE TABLE expenses_new (
          id TEXT PRIMARY KEY NOT NULL,
          date TEXT NOT NULL,
          categoryId TEXT NOT NULL,
          description TEXT NOT NULL,
          amount REAL NOT NULL,
          recurring INTEGER NOT NULL DEFAULT 0,
          paid INTEGER NOT NULL DEFAULT 0,
          type TEXT NOT NULL CHECK (type IN ('simple', 'card')),
          cardId TEXT,
          recurrenceRule TEXT,
          parentExpenseId TEXT,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL,
          FOREIGN KEY (categoryId) REFERENCES categories(id),
          FOREIGN KEY (cardId) REFERENCES cards(id),
          FOREIGN KEY (parentExpenseId) REFERENCES expenses_new(id)
        );
        INSERT INTO expenses_new
          (id, date, categoryId, description, amount, recurring, paid, type, cardId,
           recurrenceRule, parentExpenseId, createdAt, updatedAt)
        SELECT id, date, categoryId, description, amount, recurring, paid, type, cardId,
               recurrenceRule, parentExpenseId, createdAt, updatedAt
        FROM expenses;
        DROP TABLE expenses;
        ALTER TABLE expenses_new RENAME TO expenses;

        DROP TABLE IF EXISTS account_ledger;
        DROP TABLE IF EXISTS accounts;

        CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
        CREATE INDEX IF NOT EXISTS idx_expenses_cardId ON expenses(cardId);
        CREATE INDEX IF NOT EXISTS idx_expenses_categoryId ON expenses(categoryId);
        CREATE INDEX IF NOT EXISTS idx_expenses_type ON expenses(type);
        CREATE INDEX IF NOT EXISTS idx_expenses_paid ON expenses(paid);
        CREATE INDEX IF NOT EXISTS idx_card_invoices_card_month ON card_invoices(cardId, yearMonth);
        CREATE INDEX IF NOT EXISTS idx_card_invoices_paid ON card_invoices(paid);
        CREATE INDEX IF NOT EXISTS idx_cards_deletedAt ON cards(deletedAt);
      `);
    },
  },
  {
    version: 4,
    name: 'expenses_sort_order',
    up: (db) => {
      db.exec(`
        ALTER TABLE expenses ADD COLUMN sortOrder INTEGER;
      `);
    },
  },
  {
    version: 5,
    name: 'expenses_row_color',
    up: (db) => {
      db.exec(`
        ALTER TABLE expenses ADD COLUMN rowColor TEXT;
      `);
    },
  },
  {
    version: 6,
    name: 'unimed_receipt_reports',
    up: (db) => {
      db.exec(`
        CREATE TABLE unimed_receipt_reports (
          id TEXT PRIMARY KEY NOT NULL,
          yearMonth TEXT NOT NULL UNIQUE,
          status TEXT NOT NULL CHECK (status IN ('pending', 'informed', 'not_informed')),
          informedAt TEXT,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL
        );
      `);
    },
  },
];

export const CURRENT_SCHEMA_VERSION = migrations.reduce(
  (max, m) => Math.max(max, m.version),
  0,
);

export function applyMigrations(db: Database.Database): void {
  const row = db.pragma('user_version', { simple: true }) as number;
  let current = typeof row === 'number' ? row : 0;

  // SQLite ignores PRAGMA foreign_keys changes inside a transaction.
  // Disable FKs before each migration so table rebuilds (DROP/rename) can run.
  for (const migration of migrations) {
    if (migration.version <= current) continue;
    db.pragma('foreign_keys = OFF');
    const run = db.transaction(() => {
      migration.up(db);
      db.pragma(`user_version = ${migration.version}`);
    });
    run();
    current = migration.version;
  }
  db.pragma('foreign_keys = ON');
}

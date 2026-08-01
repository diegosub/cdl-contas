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
];

export const CURRENT_SCHEMA_VERSION = migrations.reduce(
  (max, m) => Math.max(max, m.version),
  0,
);

export function applyMigrations(db: Database.Database): void {
  const row = db.pragma('user_version', { simple: true }) as number;
  let current = typeof row === 'number' ? row : 0;

  for (const migration of migrations) {
    if (migration.version <= current) continue;
    const run = db.transaction(() => {
      migration.up(db);
      db.pragma(`user_version = ${migration.version}`);
    });
    run();
    current = migration.version;
  }
}

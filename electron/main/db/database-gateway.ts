import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { applyMigrations } from './migrations';

export class DatabaseGateway {
  private db: Database.Database | null = null;

  open(dbPath: string): void {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
  }

  migrate(): void {
    applyMigrations(this.requireDb());
  }

  getDb(): Database.Database {
    return this.requireDb();
  }

  transaction<T>(fn: () => T): T {
    const db = this.requireDb();
    return db.transaction(fn)();
  }

  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  private requireDb(): Database.Database {
    if (!this.db) {
      throw new Error('DatabaseGateway: o banco de dados não está aberto');
    }
    return this.db;
  }
}

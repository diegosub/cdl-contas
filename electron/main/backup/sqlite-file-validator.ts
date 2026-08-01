import fs from 'node:fs';
import Database from 'better-sqlite3';

const SQLITE_HEADER = 'SQLite format 3\0';
const CORE_TABLES = ['users', 'categories', 'cards', 'expenses', 'settings'];

export interface SqliteFileInspection {
  userVersion: number;
  hasCoreTables: boolean;
}

/** Checks the 16-byte SQLite magic header, without opening the file as a database. */
export function isSqliteHeader(filePath: string): boolean {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(SQLITE_HEADER.length);
    fs.readSync(fd, buffer, 0, buffer.length, 0);
    return buffer.toString('utf-8') === SQLITE_HEADER;
  } finally {
    fs.closeSync(fd);
  }
}

/** Opens the file read-only and reports its schema version and whether the core Syscong tables exist. */
export function inspectSqliteFile(filePath: string): SqliteFileInspection {
  const db = new Database(filePath, { readonly: true, fileMustExist: true });
  try {
    const userVersion = db.pragma('user_version', { simple: true }) as number;
    const placeholders = CORE_TABLES.map(() => '?').join(', ');
    const rows = db
      .prepare(
        `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${placeholders})`,
      )
      .all(...CORE_TABLES) as { name: string }[];
    const found = new Set(rows.map((r) => r.name));
    const hasCoreTables = CORE_TABLES.every((table) => found.has(table));
    return { userVersion, hasCoreTables };
  } finally {
    db.close();
  }
}

import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseGateway } from '../db/database-gateway';
import { CURRENT_SCHEMA_VERSION } from '../db/migrations/index';
import { inspectSqliteFile, isSqliteHeader } from './sqlite-file-validator';

describe('CURRENT_SCHEMA_VERSION', () => {
  it('equals the highest migration version (today: 6) and matches a freshly migrated DB', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(6);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'syscong-schema-version-'));
    const dbPath = path.join(dir, 'db.sqlite');
    const gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    const userVersion = gateway.getDb().pragma('user_version', { simple: true });
    gateway.close();
    fs.rmSync(dir, { recursive: true, force: true });

    expect(userVersion).toBe(CURRENT_SCHEMA_VERSION);
  });
});

describe('isSqliteHeader / inspectSqliteFile', () => {
  let dir: string;
  let migratedDbPath: string;
  let emptySqliteDbPath: string;
  let textFilePath: string;
  let gateway: DatabaseGateway;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'syscong-sqlite-validator-'));
    migratedDbPath = path.join(dir, 'migrated.sqlite');
    emptySqliteDbPath = path.join(dir, 'empty.sqlite');
    textFilePath = path.join(dir, 'not-a-db.txt');

    gateway = new DatabaseGateway();
    gateway.open(migratedDbPath);
    gateway.migrate();

    new Database(emptySqliteDbPath).close();
    fs.writeFileSync(textFilePath, 'this is a plain text file, not a database');
  });

  afterEach(() => {
    gateway.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('isSqliteHeader returns false for a plain text file', () => {
    expect(isSqliteHeader(textFilePath)).toBe(false);
  });

  it('isSqliteHeader returns true for a real .sqlite file generated via DatabaseGateway', () => {
    expect(isSqliteHeader(migratedDbPath)).toBe(true);
  });

  it('inspectSqliteFile returns userVersion and hasCoreTables true for a migrated Syscong database', () => {
    const result = inspectSqliteFile(migratedDbPath);
    expect(result).toEqual({ userVersion: CURRENT_SCHEMA_VERSION, hasCoreTables: true });
  });

  it('inspectSqliteFile returns hasCoreTables false for a valid but empty SQLite file', () => {
    const result = inspectSqliteFile(emptySqliteDbPath);
    expect(result.hasCoreTables).toBe(false);
  });

  it('inspectSqliteFile throws for a path that is not a valid SQLite file', () => {
    expect(() => inspectSqliteFile(textFilePath)).toThrow();
  });
});

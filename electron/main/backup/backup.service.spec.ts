import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseGateway } from '../db/database-gateway';
import { CURRENT_SCHEMA_VERSION } from '../db/migrations/index';
import { DomainError } from '../domain/errors';
import { BackupConfigStore } from './backup-config-store';
import { BackupService } from './backup.service';

describe('BackupService', () => {
  let tmpDir: string;
  let dbPath: string;
  let backupFolder: string;
  let gateway: DatabaseGateway;
  let configStore: BackupConfigStore;
  let service: BackupService;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'syscong-backup-service-'));
    dbPath = path.join(tmpDir, 'syscong.sqlite');
    backupFolder = path.join(tmpDir, 'backups');
    fs.mkdirSync(backupFolder, { recursive: true });

    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();

    configStore = new BackupConfigStore(path.join(tmpDir, 'backup-config.json'));
    service = new BackupService(gateway, configStore, { dbPath });
  });

  afterEach(() => {
    gateway.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('getStatus returns backupFolderPath/lastBackupAt sourced from the config store', () => {
    expect(service.getStatus()).toEqual({ backupFolderPath: null, lastBackupAt: null });

    configStore.setBackupFolder(backupFolder);
    expect(service.getStatus()).toEqual({
      backupFolderPath: backupFolder,
      lastBackupAt: null,
    });
  });

  it('setBackupFolder delegates to configStore.setBackupFolder and reflects immediately in getStatus', () => {
    service.setBackupFolder(backupFolder);

    expect(service.getStatus().backupFolderPath).toBe(backupFolder);
    expect(configStore.get().backupFolderPath).toBe(backupFolder);
  });

  it('createBackup throws DomainError BACKUP_NO_FOLDER when no folder is configured', async () => {
    await expect(service.createBackup()).rejects.toThrow(DomainError);
    await expect(service.createBackup()).rejects.toMatchObject({ code: 'BACKUP_NO_FOLDER' });
  });

  it('createBackup throws DomainError BACKUP_FOLDER_UNAVAILABLE when the configured folder no longer exists', async () => {
    const missingFolder = path.join(tmpDir, 'does-not-exist');
    service.setBackupFolder(missingFolder);

    await expect(service.createBackup()).rejects.toThrow(DomainError);
    await expect(service.createBackup()).rejects.toMatchObject({
      code: 'BACKUP_FOLDER_UNAVAILABLE',
    });
  });

  it('createBackup throws DomainError BACKUP_FOLDER_UNAVAILABLE when the configured folder is not writable', async () => {
    const readonlyFolder = path.join(tmpDir, 'readonly');
    fs.mkdirSync(readonlyFolder);
    fs.chmodSync(readonlyFolder, 0o500);
    service.setBackupFolder(readonlyFolder);

    try {
      await expect(service.createBackup()).rejects.toMatchObject({
        code: 'BACKUP_FOLDER_UNAVAILABLE',
      });
    } finally {
      fs.chmodSync(readonlyFolder, 0o700);
    }
  });

  it('createBackup writes a real file named via buildBackupFileName, updates lastBackupAt, and keeps the db open and usable', async () => {
    service.setBackupFolder(backupFolder);
    const now = new Date(2026, 7, 1, 8, 56, 12);

    const result = await service.createBackup(now);

    expect(result.fileName).toBe('syscong-backup-2026-08-01-085612.sqlite');
    expect(result.filePath).toBe(path.join(backupFolder, result.fileName));
    expect(fs.existsSync(result.filePath)).toBe(true);
    expect(service.getStatus().lastBackupAt).toBe(now.toISOString());
    expect(gateway.getDb().open).toBe(true);
    expect(() => gateway.getDb().prepare('SELECT 1').get()).not.toThrow();
  });

  it('two createBackup calls within the same second (same resulting name) overwrite the file without throwing', async () => {
    service.setBackupFolder(backupFolder);
    const now = new Date(2026, 7, 1, 8, 56, 12);

    const first = await service.createBackup(now);
    const second = await service.createBackup(now);

    expect(second.fileName).toBe(first.fileName);
    expect(second.filePath).toBe(first.filePath);
    expect(fs.existsSync(first.filePath)).toBe(true);
  });

  describe('validateRestoreFile', () => {
    function createMigratedDb(fileName: string): string {
      const p = path.join(tmpDir, fileName);
      const gw = new DatabaseGateway();
      gw.open(p);
      gw.migrate();
      gw.close();
      return p;
    }

    it('throws DomainError RESTORE_SAME_FILE when filePath resolves to the current dbPath', () => {
      expect(() => service.validateRestoreFile(dbPath)).toThrow(DomainError);
      expect(() => service.validateRestoreFile(dbPath)).toThrow(
        expect.objectContaining({ code: 'RESTORE_SAME_FILE' }),
      );
      // current db remains open and usable after the rejection
      expect(() => gateway.getDb().prepare('SELECT 1').get()).not.toThrow();
    });

    it('throws DomainError RESTORE_INVALID_FILE for a nonexistent file', () => {
      const missing = path.join(tmpDir, 'nope.sqlite');
      expect(() => service.validateRestoreFile(missing)).toThrow(
        expect.objectContaining({ code: 'RESTORE_INVALID_FILE' }),
      );
    });

    it('throws DomainError RESTORE_INVALID_FILE for a .txt file renamed to .sqlite', () => {
      const fakeSqlite = path.join(tmpDir, 'fake.sqlite');
      fs.writeFileSync(fakeSqlite, 'just a plain text file, not a real database');

      expect(() => service.validateRestoreFile(fakeSqlite)).toThrow(
        expect.objectContaining({ code: 'RESTORE_INVALID_FILE' }),
      );
      expect(() => gateway.getDb().prepare('SELECT 1').get()).not.toThrow();
    });

    it('throws DomainError RESTORE_INVALID_FILE for a valid SQLite file missing the core tables', () => {
      const emptySqlite = path.join(tmpDir, 'empty.sqlite');
      new Database(emptySqlite).close();

      expect(() => service.validateRestoreFile(emptySqlite)).toThrow(
        expect.objectContaining({ code: 'RESTORE_INVALID_FILE' }),
      );
    });

    it('throws DomainError RESTORE_SCHEMA_TOO_NEW when the file user_version exceeds CURRENT_SCHEMA_VERSION', () => {
      const tooNew = createMigratedDb('too-new.sqlite');
      const raw = new Database(tooNew);
      raw.pragma('user_version = 999');
      raw.close();

      expect(() => service.validateRestoreFile(tooNew)).toThrow(
        expect.objectContaining({ code: 'RESTORE_SCHEMA_TOO_NEW' }),
      );
      expect(() => gateway.getDb().prepare('SELECT 1').get()).not.toThrow();
    });

    it('returns { userVersion } without throwing for a valid and compatible Syscong backup', () => {
      const validBackup = createMigratedDb('valid-backup.sqlite');

      const result = service.validateRestoreFile(validBackup);

      expect(result).toEqual({ userVersion: CURRENT_SCHEMA_VERSION });
    });
  });
});

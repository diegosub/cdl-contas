import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BackupConfigStore } from './backup-config-store';

describe('BackupConfigStore', () => {
  let configPath: string;
  let store: BackupConfigStore;

  beforeEach(() => {
    configPath = path.join(
      os.tmpdir(),
      `syscong-backup-config-${Date.now()}-${Math.random()}`,
      'backup-config.json',
    );
    store = new BackupConfigStore(configPath);
  });

  afterEach(() => {
    const dir = path.dirname(configPath);
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  });

  it('get() returns null defaults when the config file does not exist', () => {
    expect(fs.existsSync(configPath)).toBe(false);
    expect(store.get()).toEqual({ backupFolderPath: null, lastBackupAt: null });
  });

  it('get() returns null defaults without throwing when the file contains invalid JSON', () => {
    fs.mkdirSync(path.dirname(configPath), { recursive: true });
    fs.writeFileSync(configPath, '{ this is not valid json');

    expect(() => store.get()).not.toThrow();
    expect(store.get()).toEqual({ backupFolderPath: null, lastBackupAt: null });
  });

  it('setBackupFolder persists immediately (creating the parent dir) and get() reflects it', () => {
    expect(fs.existsSync(path.dirname(configPath))).toBe(false);

    store.setBackupFolder('/Users/test/Backups');

    expect(fs.existsSync(configPath)).toBe(true);
    expect(store.get()).toEqual({
      backupFolderPath: '/Users/test/Backups',
      lastBackupAt: null,
    });
  });

  it('setLastBackupAt persists and get() reflects it without erasing backupFolderPath', () => {
    store.setBackupFolder('/Users/test/Backups');

    store.setLastBackupAt('2026-08-01T12:00:00.000Z');

    expect(store.get()).toEqual({
      backupFolderPath: '/Users/test/Backups',
      lastBackupAt: '2026-08-01T12:00:00.000Z',
    });
  });
});

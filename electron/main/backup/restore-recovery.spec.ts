import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseGateway } from '../db/database-gateway';
import {
  clearRestoreMarker,
  recoverFromInterruptedRestore,
  restoreMarkerPath,
  writeRestoreMarker,
} from './restore-recovery';

describe('recoverFromInterruptedRestore', () => {
  let tmpDir: string;
  let dbPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'syscong-restore-recovery-'));
    dbPath = path.join(tmpDir, 'syscong.sqlite');
    const gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    gateway.close();
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('is a no-op when no marker file exists on disk', () => {
    expect(() => recoverFromInterruptedRestore(dbPath)).not.toThrow();
    expect(fs.existsSync(restoreMarkerPath(dbPath))).toBe(false);
  });

  it('restores dbPath from the safety backup referenced in the marker and removes the marker', () => {
    const safetyPath = path.join(tmpDir, 'safety.sqlite');
    fs.copyFileSync(dbPath, safetyPath);

    const gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.getDb().exec(`INSERT INTO categories (id, name, color, createdAt, updatedAt) VALUES ('c1', 'Lost', NULL, '2026-01-01', '2026-01-01')`);
    gateway.close();

    writeRestoreMarker(dbPath, safetyPath);
    recoverFromInterruptedRestore(dbPath);

    const restored = new DatabaseGateway();
    restored.open(dbPath);
    const rows = restored.getDb().prepare(`SELECT name FROM categories`).all() as { name: string }[];
    restored.close();

    expect(rows).toEqual([]);
    expect(fs.existsSync(restoreMarkerPath(dbPath))).toBe(false);
  });

  it('removes the marker even when the referenced safety backup no longer exists', () => {
    writeRestoreMarker(dbPath, path.join(tmpDir, 'missing.sqlite'));

    expect(() => recoverFromInterruptedRestore(dbPath)).not.toThrow();
    expect(fs.existsSync(restoreMarkerPath(dbPath))).toBe(false);
  });
});

describe('writeRestoreMarker / clearRestoreMarker', () => {
  it('writes and clears the marker file', () => {
    const dbPath = path.join(os.tmpdir(), `marker-test-${Date.now()}.sqlite`);
    const markerPath = restoreMarkerPath(dbPath);

    writeRestoreMarker(dbPath, '/tmp/safety.sqlite');
    expect(fs.existsSync(markerPath)).toBe(true);
    expect(JSON.parse(fs.readFileSync(markerPath, 'utf-8'))).toEqual({
      safetyBackupPath: '/tmp/safety.sqlite',
    });

    clearRestoreMarker(dbPath);
    expect(fs.existsSync(markerPath)).toBe(false);
  });
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseGateway } from '../db/database-gateway';
import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let settings: SettingsService;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-set-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    settings = new SettingsService(gateway);
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  it('get returns seed defaults (dueAlertDays=3, spendingLimit=0, income=0)', () => {
    expect(settings.get()).toEqual({
      spendingLimit: 0,
      income: 0,
      dueAlertDays: 3,
    });
  });

  it('update persists partial fields and returns full Settings', () => {
    const updated = settings.update({ spendingLimit: 1500, income: 4000 });
    expect(updated).toEqual({
      spendingLimit: 1500,
      income: 4000,
      dueAlertDays: 3,
    });
    expect(settings.get()).toEqual(updated);

    const again = settings.update({ dueAlertDays: 7 });
    expect(again.dueAlertDays).toBe(7);
    expect(again.spendingLimit).toBe(1500);
    expect(again.income).toBe(4000);
  });

  it('update rejects negative spendingLimit or income', () => {
    expect(() => settings.update({ spendingLimit: -1 })).toThrow(/settings/i);
    expect(() => settings.update({ income: -0.01 })).toThrow(/settings/i);
    expect(settings.get()).toEqual({
      spendingLimit: 0,
      income: 0,
      dueAlertDays: 3,
    });
  });

  it('update rejects non-integer or negative dueAlertDays', () => {
    expect(() => settings.update({ dueAlertDays: 1.5 })).toThrow(/settings/i);
    expect(() => settings.update({ dueAlertDays: -1 })).toThrow(/settings/i);
    expect(settings.get().dueAlertDays).toBe(3);
  });
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DomainError } from '../domain/errors';
import { DatabaseGateway } from '../db/database-gateway';
import { UnimedReceiptService } from './unimed-receipt.service';

describe('UnimedReceiptService ensure + list', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let unimed: UnimedReceiptService;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-unimed-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    unimed = new UnimedReceiptService(gateway);
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  function insertReport(row: {
    id: string;
    yearMonth: string;
    status: 'pending' | 'informed' | 'not_informed';
    informedAt: string | null;
  }): void {
    const now = '2026-01-15T12:00:00.000Z';
    gateway
      .getDb()
      .prepare(
        `INSERT INTO unimed_receipt_reports
          (id, yearMonth, status, informedAt, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(row.id, row.yearMonth, row.status, row.informedAt, now, now);
  }

  it('ensure on empty db for 2026-09 creates exactly one pending with informedAt null', () => {
    const current = unimed.ensure(new Date(2026, 8, 4));
    expect(current.yearMonth).toBe('2026-09');
    expect(current.status).toBe('pending');
    expect(current.informedAt).toBeNull();
    expect(unimed.list()).toHaveLength(1);
  });

  it('second ensure in the same month does not duplicate or change status or informedAt', () => {
    const first = unimed.ensure(new Date(2026, 8, 4));
    const second = unimed.ensure(new Date(2026, 8, 20));
    expect(second.id).toBe(first.id);
    expect(second.status).toBe('pending');
    expect(second.informedAt).toBeNull();
    expect(unimed.list()).toHaveLength(1);
  });

  it('ensure in February reclassifies January pending to not_informed and creates February pending', () => {
    insertReport({
      id: 'jan-pending',
      yearMonth: '2026-01',
      status: 'pending',
      informedAt: null,
    });

    const current = unimed.ensure(new Date(2026, 1, 1));
    expect(current.yearMonth).toBe('2026-02');
    expect(current.status).toBe('pending');
    expect(current.informedAt).toBeNull();

    const jan = unimed.list().find((r) => r.yearMonth === '2026-01');
    expect(jan).toMatchObject({
      id: 'jan-pending',
      status: 'not_informed',
      informedAt: null,
    });
  });

  it('ensure in February leaves January informed (with informedAt) untouched', () => {
    insertReport({
      id: 'jan-informed',
      yearMonth: '2026-01',
      status: 'informed',
      informedAt: '2026-01-20T10:00:00.000Z',
    });

    const current = unimed.ensure(new Date(2026, 1, 1));
    expect(current.yearMonth).toBe('2026-02');
    expect(current.status).toBe('pending');

    const jan = unimed.list().find((r) => r.yearMonth === '2026-01');
    expect(jan).toMatchObject({
      id: 'jan-informed',
      status: 'informed',
      informedAt: '2026-01-20T10:00:00.000Z',
    });
  });

  it('ensure in February leaves January already not_informed untouched', () => {
    insertReport({
      id: 'jan-missed',
      yearMonth: '2026-01',
      status: 'not_informed',
      informedAt: null,
    });

    unimed.ensure(new Date(2026, 1, 1));

    const jan = unimed.list().find((r) => r.yearMonth === '2026-01');
    expect(jan).toMatchObject({
      id: 'jan-missed',
      status: 'not_informed',
      informedAt: null,
    });
  });

  it('list returns all reports by yearMonth descending and does not invent months', () => {
    insertReport({
      id: 'm-jan',
      yearMonth: '2026-01',
      status: 'not_informed',
      informedAt: null,
    });
    insertReport({
      id: 'm-mar',
      yearMonth: '2026-03',
      status: 'informed',
      informedAt: '2026-03-02T00:00:00.000Z',
    });

    const listed = unimed.list();
    expect(listed.map((r) => r.yearMonth)).toEqual(['2026-03', '2026-01']);
    expect(listed.some((r) => r.yearMonth === '2026-02')).toBe(false);
  });
});

describe('UnimedReceiptService inform + undo', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let unimed: UnimedReceiptService;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-unimed-mut-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    unimed = new UnimedReceiptService(gateway);
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  function insertReport(row: {
    id: string;
    yearMonth: string;
    status: 'pending' | 'informed' | 'not_informed';
    informedAt: string | null;
  }): void {
    const now = '2026-01-15T12:00:00.000Z';
    gateway
      .getDb()
      .prepare(
        `INSERT INTO unimed_receipt_reports
          (id, yearMonth, status, informedAt, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(row.id, row.yearMonth, row.status, row.informedAt, now, now);
  }

  it('inform on current pending persists informed and informedAt from now', () => {
    const current = unimed.ensure(new Date(2026, 8, 4));
    const clicked = new Date(2026, 8, 10, 15, 30);
    const result = unimed.inform(current.id, clicked);
    expect(result.status).toBe('informed');
    expect(result.informedAt).toBe(clicked.toISOString());
    expect(unimed.list()).toHaveLength(1);
  });

  it('undo on current informed returns pending and clears informedAt', () => {
    const current = unimed.ensure(new Date(2026, 8, 4));
    unimed.inform(current.id, new Date(2026, 8, 10));
    const undone = unimed.undo(current.id, new Date(2026, 8, 11));
    expect(undone.status).toBe('pending');
    expect(undone.informedAt).toBeNull();
  });

  it('inform on a past not_informed marks informed without changing the current month', () => {
    insertReport({
      id: 'aug-missed',
      yearMonth: '2026-08',
      status: 'not_informed',
      informedAt: null,
    });
    const september = unimed.ensure(new Date(2026, 8, 4));
    const clicked = new Date(2026, 8, 5, 9, 0);
    const late = unimed.inform('aug-missed', clicked);
    expect(late.status).toBe('informed');
    expect(late.informedAt).toBe(clicked.toISOString());
    expect(late.yearMonth).toBe('2026-08');
    expect(unimed.list().find((r) => r.id === september.id)).toMatchObject({
      status: 'pending',
      informedAt: null,
    });
  });

  it('undo on a past informed returns not_informed not pending', () => {
    insertReport({
      id: 'aug-done',
      yearMonth: '2026-08',
      status: 'informed',
      informedAt: '2026-08-12T12:00:00.000Z',
    });
    unimed.ensure(new Date(2026, 8, 4));
    const undone = unimed.undo('aug-done', new Date(2026, 8, 4));
    expect(undone.status).toBe('not_informed');
    expect(undone.informedAt).toBeNull();
    expect(undone.yearMonth).toBe('2026-08');
  });

  it('inform with unknown id throws DomainError and leaves rows unchanged', () => {
    const current = unimed.ensure(new Date(2026, 8, 4));
    expect(() => unimed.inform('missing-id', new Date(2026, 8, 4))).toThrow(DomainError);
    expect(() => unimed.inform('missing-id', new Date(2026, 8, 4))).toThrow(/não encontrad/i);
    expect(unimed.list()).toEqual([
      expect.objectContaining({
        id: current.id,
        status: 'pending',
        informedAt: null,
      }),
    ]);
  });

  it('second inform on already informed is a no-op and keeps the original informedAt', () => {
    const current = unimed.ensure(new Date(2026, 8, 4));
    const firstAt = new Date(2026, 8, 10, 8, 0);
    unimed.inform(current.id, firstAt);
    const again = unimed.inform(current.id, new Date(2026, 8, 11, 18, 0));
    expect(again.status).toBe('informed');
    expect(again.informedAt).toBe(firstAt.toISOString());
  });
});

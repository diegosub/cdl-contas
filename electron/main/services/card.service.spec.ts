import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { DomainError } from '../domain/errors';
import { DatabaseGateway } from '../db/database-gateway';
import { CardService } from './card.service';
import { CategoryService } from './category.service';

describe('CardService', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let cards: CardService;
  let categories: CategoryService;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-card-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    cards = new CardService(gateway);
    categories = new CategoryService(gateway);
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  function insertCardExpense(opts: {
    cardId: string;
    categoryId: string;
    amount: number;
    date: string;
  }): void {
    const now = new Date().toISOString();
    gateway
      .getDb()
      .prepare(
        `INSERT INTO expenses
         (id, date, categoryId, description, amount, recurring, paid, type, cardId, accountId,
          recurrenceRule, parentExpenseId, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, 0, 0, 'card', ?, NULL, NULL, NULL, ?, ?)`,
      )
      .run(uuidv4(), opts.date, opts.categoryId, 'Gasto', opts.amount, opts.cardId, now, now);
  }

  it('creates a card with metadata and spentAmount 0', () => {
    const created = cards.create({
      name: 'Nubank',
      invoiceLimit: 5000,
      dueDay: 15,
      closingDay: 10,
    });
    expect(created.name).toBe('Nubank');
    expect(created.invoiceLimit).toBe(5000);
    expect(created.dueDay).toBe(15);
    expect(created.closingDay).toBe(10);
    expect(created.spentAmount).toBe(0);
    expect(created.deletedAt).toBeNull();
  });

  it('updates card name, limit and cycle days', () => {
    const created = cards.create({
      name: 'Old',
      invoiceLimit: 1000,
      dueDay: 5,
      closingDay: 1,
    });
    const updated = cards.update(created.id, {
      name: 'New',
      invoiceLimit: 2500,
      dueDay: 20,
      closingDay: 15,
    });
    expect(updated.name).toBe('New');
    expect(updated.invoiceLimit).toBe(2500);
    expect(updated.dueDay).toBe(20);
    expect(updated.closingDay).toBe(15);
    expect(cards.getById(created.id)).toEqual(updated);
  });

  it('rejects dueDay and closingDay outside 1–31 on create and update', () => {
    expect(() =>
      cards.create({ name: 'Bad', invoiceLimit: 100, dueDay: 0, closingDay: 10 }),
    ).toThrow(DomainError);
    expect(() =>
      cards.create({ name: 'Bad', invoiceLimit: 100, dueDay: 32, closingDay: 10 }),
    ).toThrow(/dueDay/i);
    expect(() =>
      cards.create({ name: 'Bad', invoiceLimit: 100, dueDay: 10, closingDay: 0 }),
    ).toThrow(/closingDay/i);
    expect(() =>
      cards.create({ name: 'Bad', invoiceLimit: 100, dueDay: 10, closingDay: 32 }),
    ).toThrow(DomainError);

    const created = cards.create({
      name: 'Ok',
      invoiceLimit: 100,
      dueDay: 10,
      closingDay: 5,
    });
    expect(() => cards.update(created.id, { dueDay: 0 })).toThrow(/dueDay/i);
    expect(() => cards.update(created.id, { closingDay: 31.5 })).toThrow(/closingDay/i);
  });

  it('list omits soft-deleted cards', () => {
    const a = cards.create({ name: 'A', invoiceLimit: 1, dueDay: 5, closingDay: 1 });
    const b = cards.create({ name: 'B', invoiceLimit: 2, dueDay: 5, closingDay: 1 });
    cards.delete(a.id);
    expect(cards.list().map((c) => c.id)).toEqual([b.id]);
  });

  it('soft-delete sets deletedAt and hides from list', () => {
    const created = cards.create({ name: 'Temp', invoiceLimit: 100, dueDay: 20, closingDay: 10 });
    cards.delete(created.id);
    expect(cards.list()).toHaveLength(0);
    const resolved = cards.getById(created.id, { includeDeleted: true });
    expect(resolved!.deletedAt).not.toBeNull();
    expect(resolved!.name).toBe('Temp');
  });

  it('recalculateSpentAmount sums card expenses in the current open cycle', () => {
    const category = categories.create({ name: 'Casa' });
    const card = cards.create({
      name: 'Ciclo',
      invoiceLimit: 3000,
      dueDay: 15,
      closingDay: 10,
    });

    // Fix "today" via recalculate with asOf: 2026-07-15 → open cycle is Aug (Jul 11–Aug 10)
    insertCardExpense({
      cardId: card.id,
      categoryId: category.id,
      amount: 100,
      date: '2026-07-12', // in Aug cycle
    });
    insertCardExpense({
      cardId: card.id,
      categoryId: category.id,
      amount: 50,
      date: '2026-07-05', // in Jul cycle — excluded
    });
    insertCardExpense({
      cardId: card.id,
      categoryId: category.id,
      amount: 25,
      date: '2026-08-10', // last day of Aug cycle
    });

    const spent = cards.recalculateSpentAmount(card.id, new Date(Date.UTC(2026, 6, 15, 12)));
    expect(spent).toBe(125);
    expect(cards.getById(card.id)!.spentAmount).toBe(125);
  });
});

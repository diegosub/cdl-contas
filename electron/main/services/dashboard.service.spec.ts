import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseGateway } from '../db/database-gateway';
import { AccountService } from './account.service';
import { CardService } from './card.service';
import { CategoryService } from './category.service';
import { DashboardService } from './dashboard.service';
import { ExpenseService } from './expense.service';

describe('DashboardService', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let accounts: AccountService;
  let cards: CardService;
  let categories: CategoryService;
  let expenses: ExpenseService;
  let dashboard: DashboardService;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-dash-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    accounts = new AccountService(gateway);
    cards = new CardService(gateway, accounts);
    categories = new CategoryService(gateway);
    expenses = new ExpenseService(gateway, accounts, cards);
    dashboard = new DashboardService(gateway, cards);
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  it('lastSixMonths returns exactly 6 points ending at civil month of asOf', () => {
    const asOf = new Date(Date.UTC(2026, 6, 23, 12)); // Jul 2026
    const points = dashboard.lastSixMonths(asOf);
    expect(points).toHaveLength(6);
    expect(points.map((p) => p.yearMonth)).toEqual([
      '2026-02',
      '2026-03',
      '2026-04',
      '2026-05',
      '2026-06',
      '2026-07',
    ]);
  });

  it('lastSixMonths includes zero months in the series', () => {
    const category = categories.create({ name: 'Só um' });
    const account = accounts.create({ name: 'Corrente', balance: 500 });
    expenses.create({
      date: '2026-07-10',
      categoryId: category.id,
      description: 'Só julho',
      amount: 50,
      recurring: false,
      paid: false,
      type: 'simple',
      accountId: account.id,
    });

    const points = dashboard.lastSixMonths(new Date(Date.UTC(2026, 6, 15, 12)));
    expect(points).toHaveLength(6);
    expect(points.find((p) => p.yearMonth === '2026-07')!.total).toBe(50);
    expect(points.filter((p) => p.yearMonth !== '2026-07').every((p) => p.total === 0)).toBe(
      true,
    );
  });

  it('lastSixMonths sums simple (calendar) and card (invoice window) attribution', () => {
    const category = categories.create({ name: 'Geral' });
    const account = accounts.create({ name: 'Corrente', balance: 500 });
    const card = cards.create({
      name: 'Nubank',
      invoiceLimit: 3000,
      dueDay: 15,
      closingDay: 10,
    });

    expenses.create({
      date: '2026-07-05',
      categoryId: category.id,
      description: 'Simples',
      amount: 30,
      recurring: false,
      paid: false,
      type: 'simple',
      accountId: account.id,
    });
    // Jun 15 → July invoice window (closingDay 10)
    expenses.create({
      date: '2026-06-15',
      categoryId: category.id,
      description: 'Card',
      amount: 70,
      recurring: false,
      paid: false,
      type: 'card',
      cardId: card.id,
    });

    const points = dashboard.lastSixMonths(new Date(Date.UTC(2026, 6, 20, 12)));
    expect(points.find((p) => p.yearMonth === '2026-07')!.total).toBe(100);
  });

  it('categoriesByMonth returns totals > 0 ordered desc', () => {
    const catA = categories.create({ name: 'Alimentação' });
    const catB = categories.create({ name: 'Transporte' });
    const catC = categories.create({ name: 'Lazer' });
    const account = accounts.create({ name: 'Corrente', balance: 1000 });

    expenses.create({
      date: '2026-07-01',
      categoryId: catA.id,
      description: 'Mercado',
      amount: 200,
      recurring: false,
      paid: false,
      type: 'simple',
      accountId: account.id,
    });
    expenses.create({
      date: '2026-07-02',
      categoryId: catB.id,
      description: 'Uber',
      amount: 50,
      recurring: false,
      paid: false,
      type: 'simple',
      accountId: account.id,
    });
    expenses.create({
      date: '2026-07-03',
      categoryId: catC.id,
      description: 'Cinema',
      amount: 80,
      recurring: false,
      paid: false,
      type: 'simple',
      accountId: account.id,
    });

    const ranking = dashboard.categoriesByMonth('2026-07');
    expect(ranking.map((r) => r.name)).toEqual(['Alimentação', 'Lazer', 'Transporte']);
    expect(ranking.map((r) => r.total)).toEqual([200, 80, 50]);
    expect(ranking.every((r) => r.total > 0)).toBe(true);
  });

  it('categoriesByMonth includes card expenses with same attribution as month detail', () => {
    const catSimple = categories.create({ name: 'Casa' });
    const catCard = categories.create({ name: 'Cartão' });
    const account = accounts.create({ name: 'Corrente', balance: 500 });
    const card = cards.create({
      name: 'Nubank',
      invoiceLimit: 3000,
      dueDay: 15,
      closingDay: 10,
    });

    expenses.create({
      date: '2026-07-05',
      categoryId: catSimple.id,
      description: 'Simples',
      amount: 40,
      recurring: false,
      paid: false,
      type: 'simple',
      accountId: account.id,
    });
    // Jun 15 → July invoice window (closingDay 10)
    expenses.create({
      date: '2026-06-15',
      categoryId: catCard.id,
      description: 'Card',
      amount: 60,
      recurring: false,
      paid: false,
      type: 'card',
      cardId: card.id,
    });
    // Outside July invoice window — must not appear
    expenses.create({
      date: '2026-07-20',
      categoryId: catCard.id,
      description: 'Card próximo ciclo',
      amount: 99,
      recurring: false,
      paid: false,
      type: 'card',
      cardId: card.id,
    });

    const ranking = dashboard.categoriesByMonth('2026-07');
    expect(ranking.map((r) => r.name)).toEqual(['Cartão', 'Casa']);
    expect(ranking.map((r) => r.total)).toEqual([60, 40]);
  });

  it('categoriesByMonth resolves soft-deleted category names', () => {
    const cat = categories.create({ name: 'Excluída' });
    const account = accounts.create({ name: 'Corrente', balance: 500 });
    expenses.create({
      date: '2026-07-08',
      categoryId: cat.id,
      description: 'Gasto',
      amount: 45,
      recurring: false,
      paid: false,
      type: 'simple',
      accountId: account.id,
    });
    categories.delete(cat.id);

    const ranking = dashboard.categoriesByMonth('2026-07');
    expect(ranking).toHaveLength(1);
    expect(ranking[0]).toMatchObject({
      categoryId: cat.id,
      name: 'Excluída',
      total: 45,
    });
  });
});

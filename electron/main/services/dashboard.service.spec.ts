import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseGateway } from '../db/database-gateway';
import { CardService } from './card.service';
import { CategoryService } from './category.service';
import { DashboardService } from './dashboard.service';
import { ExpenseService } from './expense.service';

describe('DashboardService', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let cards: CardService;
  let categories: CategoryService;
  let expenses: ExpenseService;
  let dashboard: DashboardService;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-dash-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    categories = new CategoryService(gateway);
    cards = new CardService(gateway, categories);
    expenses = new ExpenseService(gateway, cards);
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
    expenses.create({
      date: '2026-07-10',
      categoryId: category.id,
      description: 'Só julho',
      amount: 50,
      recurring: false,
      paid: false,
      type: 'simple',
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

    expenses.create({
      date: '2026-07-01',
      categoryId: catA.id,
      description: 'Mercado',
      amount: 200,
      recurring: false,
      paid: false,
      type: 'simple',
    });
    expenses.create({
      date: '2026-07-02',
      categoryId: catB.id,
      description: 'Uber',
      amount: 50,
      recurring: false,
      paid: false,
      type: 'simple',
    });
    expenses.create({
      date: '2026-07-03',
      categoryId: catC.id,
      description: 'Cinema',
      amount: 80,
      recurring: false,
      paid: false,
      type: 'simple',
    });

    const ranking = dashboard.categoriesByMonth('2026-07');
    expect(ranking.map((r) => r.name)).toEqual(['Alimentação', 'Lazer', 'Transporte']);
    expect(ranking.map((r) => r.total)).toEqual([200, 80, 50]);
    expect(ranking.every((r) => r.total > 0)).toBe(true);
  });

  it('categoriesByMonth includes card expenses with same attribution as month detail', () => {
    const catSimple = categories.create({ name: 'Casa' });
    const catCard = categories.create({ name: 'Cartão' });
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
    expenses.create({
      date: '2026-07-08',
      categoryId: cat.id,
      description: 'Gasto',
      amount: 45,
      recurring: false,
      paid: false,
      type: 'simple',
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

  it('expensesByCategory returns month-attributed expenses ordered by date DESC', () => {
    const cat = categories.create({ name: 'Alimentação' });
    const card = cards.create({
      name: 'Nubank',
      invoiceLimit: 3000,
      dueDay: 15,
      closingDay: 10,
    });

    expenses.create({
      date: '2026-07-05',
      categoryId: cat.id,
      description: 'Mercado',
      amount: 80,
      recurring: false,
      paid: false,
      type: 'simple',
    });
    expenses.create({
      date: '2026-06-01',
      categoryId: cat.id,
      description: 'Fora do mês',
      amount: 999,
      recurring: false,
      paid: false,
      type: 'simple',
    });
    expenses.create({
      date: '2026-06-15',
      categoryId: cat.id,
      description: 'Card julho',
      amount: 60,
      recurring: false,
      paid: false,
      type: 'card',
      cardId: card.id,
    });
    expenses.create({
      date: '2026-07-20',
      categoryId: cat.id,
      description: 'Card próximo ciclo',
      amount: 99,
      recurring: false,
      paid: false,
      type: 'card',
      cardId: card.id,
    });
    expenses.create({
      date: '2026-07-01',
      categoryId: cat.id,
      description: 'Template recorrente',
      amount: 500,
      recurring: true,
      paid: false,
      type: 'simple',
    });

    const items = dashboard.expensesByCategory('2026-07', cat.id);
    expect(items.map((i) => i.description)).toEqual(['Mercado', 'Card julho']);
    expect(items.map((i) => i.amount)).toEqual([80, 60]);
  });
});

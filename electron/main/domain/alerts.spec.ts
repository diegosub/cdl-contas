import { describe, expect, it } from 'vitest';
import { buildMonthAlerts, type AlertSimpleInput, type AlertCardGroupInput } from './alerts';

function utcNoon(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

describe('buildMonthAlerts', () => {
  const asOf = utcNoon('2026-07-10');

  it('emits warning when 0 < daysUntil ≤ dueAlertDays for unpaid simple', () => {
    const simples: AlertSimpleInput[] = [
      { id: 's1', description: 'Aluguel', date: '2026-07-12', paid: false },
    ];
    const alerts = buildMonthAlerts({
      asOf,
      dueAlertDays: 3,
      simples,
      cardGroups: [],
    });
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      kind: 'simple',
      expenseId: 's1',
      date: '2026-07-12',
      daysUntil: 2,
      severity: 'warning',
    });
  });

  it('emits critical when daysUntil is 0 (due today) and unpaid', () => {
    const simples: AlertSimpleInput[] = [
      { id: 's1', description: 'Conta', date: '2026-07-10', paid: false },
    ];
    const alerts = buildMonthAlerts({
      asOf,
      dueAlertDays: 3,
      simples,
      cardGroups: [],
    });
    expect(alerts).toHaveLength(1);
    expect(alerts[0].severity).toBe('critical');
    expect(alerts[0].daysUntil).toBe(0);
  });

  it('emits critical when overdue (daysUntil < 0) and unpaid', () => {
    const cardGroups: AlertCardGroupInput[] = [
      {
        cardId: 'c1',
        cardName: 'Nubank',
        dueDate: '2026-07-08',
        invoicePaid: false,
      },
    ];
    const alerts = buildMonthAlerts({
      asOf,
      dueAlertDays: 3,
      simples: [],
      cardGroups,
    });
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      kind: 'invoice',
      cardId: 'c1',
      date: '2026-07-08',
      daysUntil: -2,
      severity: 'critical',
    });
  });

  it('omits alerts for paid simples and paid invoices', () => {
    const alerts = buildMonthAlerts({
      asOf,
      dueAlertDays: 5,
      simples: [{ id: 's1', description: 'Pago', date: '2026-07-10', paid: true }],
      cardGroups: [
        {
          cardId: 'c1',
          cardName: 'Visa',
          dueDate: '2026-07-09',
          invoicePaid: true,
        },
      ],
    });
    expect(alerts).toHaveLength(0);
  });

  it('respects dueAlertDays threshold changes', () => {
    const simples: AlertSimpleInput[] = [
      { id: 's1', description: 'Longe', date: '2026-07-15', paid: false },
    ];
    expect(
      buildMonthAlerts({ asOf, dueAlertDays: 3, simples, cardGroups: [] }),
    ).toHaveLength(0);
    const withWider = buildMonthAlerts({
      asOf,
      dueAlertDays: 5,
      simples,
      cardGroups: [],
    });
    expect(withWider).toHaveLength(1);
    expect(withWider[0].severity).toBe('warning');
    expect(withWider[0].daysUntil).toBe(5);
  });
});

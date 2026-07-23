import { describe, expect, it } from 'vitest';
import {
  clampDay,
  currentOpenCycle,
  invoiceDueDate,
  purchaseWindow,
} from './invoice-cycle';

function ymd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

describe('InvoiceCycle', () => {
  it('clampDay maps 31 to last day of February', () => {
    expect(clampDay(2026, 2, 31)).toBe(28);
    expect(clampDay(2024, 2, 31)).toBe(29);
    expect(clampDay(2026, 4, 31)).toBe(30);
    expect(clampDay(2026, 1, 31)).toBe(31);
  });

  it('purchaseWindow spans C+1 of previous month through C of M', () => {
    const { start, end } = purchaseWindow('2026-07', 10);
    expect(ymd(start)).toBe('2026-06-11');
    expect(ymd(end)).toBe('2026-07-10');
  });

  it('purchaseWindow respects month boundaries when closingDay is 31', () => {
    const feb = purchaseWindow('2026-02', 31);
    expect(ymd(feb.start)).toBe('2026-02-01');
    expect(ymd(feb.end)).toBe('2026-02-28');

    const mar = purchaseWindow('2026-03', 31);
    expect(ymd(mar.start)).toBe('2026-03-01');
    expect(ymd(mar.end)).toBe('2026-03-31');
  });

  it('invoiceDueDate uses D in M when D > C', () => {
    // closing 10, due 15 → due on day 15 of closing month
    expect(ymd(invoiceDueDate('2026-07', 10, 15))).toBe('2026-07-15');
  });

  it('invoiceDueDate uses D in M+1 when D ≤ C', () => {
    // closing 10, due 5 → due on day 5 of next month
    expect(ymd(invoiceDueDate('2026-07', 10, 5))).toBe('2026-08-05');
    // D === C also rolls to M+1
    expect(ymd(invoiceDueDate('2026-07', 10, 10))).toBe('2026-08-10');
  });

  it('currentOpenCycle picks cycle whose end has not passed', () => {
    // Before close on closing day itself → still current month
    const onClose = currentOpenCycle(new Date(Date.UTC(2026, 6, 10, 12)), 10);
    expect(onClose.yearMonth).toBe('2026-07');
    expect(ymd(onClose.start)).toBe('2026-06-11');
    expect(ymd(onClose.end)).toBe('2026-07-10');

    // Day after close → next month's cycle
    const afterClose = currentOpenCycle(new Date(Date.UTC(2026, 6, 11, 12)), 10);
    expect(afterClose.yearMonth).toBe('2026-08');
    expect(ymd(afterClose.start)).toBe('2026-07-11');
    expect(ymd(afterClose.end)).toBe('2026-08-10');
  });
});

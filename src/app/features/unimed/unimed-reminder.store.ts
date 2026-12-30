import { Injectable, computed, signal } from '@angular/core';
import type { UnimedReceiptReport } from '../../../../shared/models';
import { UnimedApi } from '../../core/api/unimed.api';

function civilYearMonth(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

@Injectable({ providedIn: 'root' })
export class UnimedReminderStore {
  readonly current = signal<UnimedReceiptReport | null>(null);
  readonly history = signal<UnimedReceiptReport[]>([]);
  readonly ensureError = signal<string | null>(null);
  readonly mutationError = signal<string | null>(null);
  readonly busy = signal(false);

  readonly currentPending = computed(() => this.current()?.status === 'pending');

  constructor(private readonly api: UnimedApi) {}

  async ensureAndLoad(): Promise<void> {
    this.ensureError.set(null);
    const ensured = await this.api.ensure();
    if (!ensured.ok) {
      this.ensureError.set(ensured.error.message);
      await this.applyList(null);
      return;
    }
    await this.applyList(ensured.data);
  }

  async inform(id: string): Promise<void> {
    this.mutationError.set(null);
    this.busy.set(true);
    try {
      const result = await this.api.inform(id);
      if (!result.ok) {
        this.mutationError.set(result.error.message);
        return;
      }
      await this.applyList(null);
    } finally {
      this.busy.set(false);
    }
  }

  async undo(id: string): Promise<void> {
    this.mutationError.set(null);
    this.busy.set(true);
    try {
      const result = await this.api.undo(id);
      if (!result.ok) {
        this.mutationError.set(result.error.message);
        return;
      }
      await this.applyList(null);
    } finally {
      this.busy.set(false);
    }
  }

  private async applyList(ensuredCurrent: UnimedReceiptReport | null): Promise<void> {
    const listed = await this.api.list();
    if (!listed.ok) {
      if (!this.ensureError()) {
        this.ensureError.set(listed.error.message);
      }
      if (ensuredCurrent) {
        this.split(ensuredCurrent.yearMonth, [ensuredCurrent]);
      }
      return;
    }
    const yearMonth = ensuredCurrent?.yearMonth ?? this.current()?.yearMonth ?? civilYearMonth();
    this.split(yearMonth, listed.data);
  }

  private split(currentYearMonth: string, reports: UnimedReceiptReport[]): void {
    this.current.set(reports.find((r) => r.yearMonth === currentYearMonth) ?? null);
    this.history.set(reports.filter((r) => r.yearMonth !== currentYearMonth));
  }
}

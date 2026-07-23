import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Account, LedgerEntry } from '../../../../shared/models';
import { AccountsApi } from '../../core/api/accounts.api';

@Component({
  selector: 'app-accounts-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="page">
      <h2>Contas</h2>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      <form class="form" (ngSubmit)="save()">
        <label>
          Nome
          <input name="name" [(ngModel)]="name" required />
        </label>
        @if (!editingId) {
          <label>
            Saldo inicial
            <input name="balance" type="number" step="0.01" [(ngModel)]="balance" required />
          </label>
        }
        <div class="actions">
          <button type="submit">{{ editingId ? 'Salvar' : 'Criar' }}</button>
          @if (editingId) {
            <button type="button" (click)="cancelEdit()">Cancelar</button>
          }
        </div>
      </form>

      <ul class="list">
        @for (acc of items(); track acc.id) {
          <li>
            <span class="name">{{ acc.name }}</span>
            <span class="balance">{{ formatMoney(acc.balance) }}</span>
            <button type="button" (click)="startEdit(acc)">Editar</button>
            <button type="button" (click)="showLedger(acc)">Extrato</button>
            <button type="button" (click)="remove(acc)">Excluir</button>
          </li>
        } @empty {
          <li class="empty">Nenhuma conta cadastrada.</li>
        }
      </ul>

      @if (ledgerAccount()) {
        <div class="ledger">
          <h3>Extrato — {{ ledgerAccount()!.name }}</h3>
          <button type="button" (click)="closeLedger()">Fechar</button>
          <ul>
            @for (entry of ledgerEntries(); track entry.id) {
              <li>
                <span>{{ entry.entryDate }}</span>
                <span>{{ entry.description }}</span>
                <span [class.out]="entry.direction === 'out'" [class.in]="entry.direction === 'in'">
                  {{ entry.direction === 'out' ? '−' : '+' }}{{ formatMoney(entry.amount) }}
                </span>
              </li>
            } @empty {
              <li class="empty">Sem lançamentos.</li>
            }
          </ul>
        </div>
      }
    </section>
  `,
  styles: `
    .name {
      flex: 1;
      min-width: 8rem;
      font-weight: 600;
    }
    .balance {
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      color: var(--teal-deep);
    }
    .ledger {
      margin-top: 0.35rem;
      padding: 1.1rem 1.15rem;
      border-radius: var(--radius);
      background: var(--surface);
      border: 1px solid var(--line);
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      backdrop-filter: blur(8px);
    }
    .ledger h3 {
      font-size: 1.1rem;
    }
    .ledger ul {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
    }
    .ledger li {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
      padding: 0.45rem 0;
      border-bottom: 1px dashed var(--line);
      font-size: 0.92rem;
    }
    .ledger li.empty {
      color: var(--ink-muted);
      border: none;
    }
    .in {
      color: var(--teal-deep);
      font-weight: 700;
      margin-left: auto;
    }
    .out {
      color: var(--danger);
      font-weight: 700;
      margin-left: auto;
    }
  `,
})
export class AccountsPageComponent implements OnInit {
  readonly items = signal<Account[]>([]);
  readonly error = signal<string | null>(null);
  readonly ledgerAccount = signal<Account | null>(null);
  readonly ledgerEntries = signal<LedgerEntry[]>([]);

  name = '';
  balance = 0;
  editingId: string | null = null;

  constructor(private readonly api: AccountsApi) {}

  ngOnInit(): void {
    void this.refresh();
  }

  formatMoney(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  async refresh(): Promise<void> {
    this.error.set(null);
    const result = await this.api.list();
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    this.items.set(result.data);
  }

  startEdit(acc: Account): void {
    this.editingId = acc.id;
    this.name = acc.name;
    this.balance = acc.balance;
  }

  cancelEdit(): void {
    this.editingId = null;
    this.name = '';
    this.balance = 0;
  }

  async save(): Promise<void> {
    this.error.set(null);
    const result = this.editingId
      ? await this.api.update(this.editingId, { name: this.name.trim() })
      : await this.api.create({ name: this.name.trim(), balance: Number(this.balance) });

    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }

    this.cancelEdit();
    await this.refresh();
  }

  async remove(acc: Account): Promise<void> {
    this.error.set(null);
    const result = await this.api.delete(acc.id);
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    if (this.editingId === acc.id) {
      this.cancelEdit();
    }
    if (this.ledgerAccount()?.id === acc.id) {
      this.closeLedger();
    }
    await this.refresh();
  }

  async showLedger(acc: Account): Promise<void> {
    this.error.set(null);
    const result = await this.api.getLedger(acc.id);
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    this.ledgerAccount.set(acc);
    this.ledgerEntries.set(result.data);
  }

  closeLedger(): void {
    this.ledgerAccount.set(null);
    this.ledgerEntries.set([]);
  }
}

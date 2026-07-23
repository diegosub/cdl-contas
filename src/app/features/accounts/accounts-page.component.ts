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
    .page {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      max-width: 640px;
    }
    .form {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    label {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.9rem;
    }
    input {
      padding: 0.5rem;
      font-size: 1rem;
    }
    .actions {
      display: flex;
      gap: 0.5rem;
    }
    button {
      cursor: pointer;
      padding: 0.4rem 0.75rem;
    }
    .list,
    .ledger ul {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .list > li,
    .ledger li {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .name {
      flex: 1;
      min-width: 8rem;
    }
    .balance {
      font-variant-numeric: tabular-nums;
    }
    .empty {
      color: #666;
    }
    .error {
      color: #b00020;
      margin: 0;
    }
    .ledger {
      border-top: 1px solid #ddd;
      padding-top: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .in {
      color: #0a7a32;
    }
    .out {
      color: #b00020;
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

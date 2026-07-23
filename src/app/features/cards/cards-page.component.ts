import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Card } from '../../../../shared/models';
import { CardsApi } from '../../core/api/cards.api';

@Component({
  selector: 'app-cards-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="page">
      <h2>Cartões</h2>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      <form class="form" (ngSubmit)="save()">
        <label>
          Nome
          <input name="name" [(ngModel)]="name" required />
        </label>
        <label>
          Limite da fatura
          <input name="invoiceLimit" type="number" step="0.01" [(ngModel)]="invoiceLimit" required />
        </label>
        <label>
          Dia de vencimento
          <input name="dueDay" type="number" min="1" max="31" [(ngModel)]="dueDay" required />
        </label>
        <label>
          Dia de virada
          <input name="closingDay" type="number" min="1" max="31" [(ngModel)]="closingDay" required />
        </label>
        <div class="actions">
          <button type="submit">{{ editingId ? 'Salvar' : 'Criar' }}</button>
          @if (editingId) {
            <button type="button" (click)="cancelEdit()">Cancelar</button>
          }
        </div>
      </form>

      <ul class="list">
        @for (card of items(); track card.id) {
          <li>
            <div class="info">
              <strong>{{ card.name }}</strong>
              <span>Limite: {{ formatMoney(card.invoiceLimit) }}</span>
              <span>Vencimento: dia {{ card.dueDay }}</span>
              <span>Virada: dia {{ card.closingDay }}</span>
              <span>Gasto no ciclo: {{ formatMoney(card.spentAmount) }}</span>
            </div>
            <div class="row-actions">
              <button type="button" (click)="startEdit(card)">Editar</button>
              <button type="button" (click)="remove(card)">Excluir</button>
            </div>
          </li>
        } @empty {
          <li class="empty">Nenhum cartão cadastrado.</li>
        }
      </ul>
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
    .actions,
    .row-actions {
      display: flex;
      gap: 0.5rem;
    }
    button {
      cursor: pointer;
      padding: 0.4rem 0.75rem;
    }
    .list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    li {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      align-items: flex-start;
      flex-wrap: wrap;
    }
    .info {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }
    .empty {
      color: #666;
    }
    .error {
      color: #b00020;
      margin: 0;
    }
  `,
})
export class CardsPageComponent implements OnInit {
  readonly items = signal<Card[]>([]);
  readonly error = signal<string | null>(null);

  name = '';
  invoiceLimit = 0;
  dueDay = 10;
  closingDay = 1;
  editingId: string | null = null;

  constructor(private readonly api: CardsApi) {}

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

  startEdit(card: Card): void {
    this.editingId = card.id;
    this.name = card.name;
    this.invoiceLimit = card.invoiceLimit;
    this.dueDay = card.dueDay;
    this.closingDay = card.closingDay;
  }

  cancelEdit(): void {
    this.editingId = null;
    this.name = '';
    this.invoiceLimit = 0;
    this.dueDay = 10;
    this.closingDay = 1;
  }

  async save(): Promise<void> {
    this.error.set(null);
    const payload = {
      name: this.name.trim(),
      invoiceLimit: Number(this.invoiceLimit),
      dueDay: Number(this.dueDay),
      closingDay: Number(this.closingDay),
    };

    const result = this.editingId
      ? await this.api.update(this.editingId, payload)
      : await this.api.create(payload);

    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }

    this.cancelEdit();
    await this.refresh();
  }

  async remove(card: Card): Promise<void> {
    this.error.set(null);
    const result = await this.api.delete(card.id);
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    if (this.editingId === card.id) {
      this.cancelEdit();
    }
    await this.refresh();
  }
}

import { Component, OnInit, signal } from '@angular/core';
import type { Card } from '../../../../shared/models';
import { CardsApi } from '../../core/api/cards.api';
import { CardFormModalComponent } from './card-form-modal.component';

@Component({
  selector: 'app-cards-page',
  standalone: true,
  imports: [CardFormModalComponent],
  template: `
    <section class="page cards-page">
      <header class="page-head">
        <h2>Cartões</h2>
        <button type="button" class="primary" (click)="openCreate()">Novo Cartão</button>
      </header>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      <ul class="list">
        @for (card of items(); track card.id) {
          <li class="clickable" (click)="openEdit(card)">
            <div class="info">
              <strong [style.color]="card.color || null">{{ card.name }}</strong>
              <span>Limite: {{ formatMoney(card.invoiceLimit) }}</span>
              <span>Vencimento: dia {{ card.dueDay }}</span>
              <span>Virada: dia {{ card.closingDay }}</span>
              <span>Gasto no ciclo: {{ formatMoney(card.spentAmount) }}</span>
            </div>
            <div class="row-actions">
              <button type="button" (click)="openEdit(card); $event.stopPropagation()">
                Editar
              </button>
              <button type="button" (click)="remove(card, $event)">Excluir</button>
            </div>
          </li>
        } @empty {
          <li class="empty">Nenhum cartão cadastrado.</li>
        }
      </ul>
    </section>

    @if (modalOpen()) {
      <app-card-form-modal
        [card]="editingCard()"
        (closed)="closeModal()"
        (saved)="onSaved()"
      />
    }
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }
    .cards-page {
      max-width: none;
      width: 100%;
      animation: none;
    }
    .page-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1rem;
    }
    .page-head h2 {
      margin: 0;
    }
    .list .clickable {
      cursor: pointer;
    }
    .list .clickable:hover {
      background: rgba(15, 124, 120, 0.06);
    }
  `,
})
export class CardsPageComponent implements OnInit {
  readonly items = signal<Card[]>([]);
  readonly error = signal<string | null>(null);
  readonly modalOpen = signal(false);
  readonly editingCard = signal<Card | null>(null);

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

  openCreate(): void {
    this.editingCard.set(null);
    this.modalOpen.set(true);
  }

  openEdit(card: Card): void {
    this.editingCard.set(card);
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.editingCard.set(null);
  }

  async onSaved(): Promise<void> {
    this.closeModal();
    await this.refresh();
  }

  async remove(card: Card, event: Event): Promise<void> {
    event.stopPropagation();
    if (!window.confirm(`Excluir o cartão "${card.name}"?`)) {
      return;
    }
    this.error.set(null);
    const result = await this.api.delete(card.id);
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    if (this.editingCard()?.id === card.id) {
      this.closeModal();
    }
    await this.refresh();
  }
}

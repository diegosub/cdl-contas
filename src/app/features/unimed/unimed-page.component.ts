import { Component } from '@angular/core';
import type { UnimedReceiptStatus } from '../../../../shared/models';
import { UnimedReminderStore } from './unimed-reminder.store';

function monthLabel(yearMonth: string): string {
  const [year, month] = yearMonth.split('-').map(Number);
  const raw = new Date(year, month - 1, 1).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function statusLabel(status: UnimedReceiptStatus): string {
  if (status === 'pending') return 'Pendente';
  if (status === 'informed') return 'Informado';
  return 'Não informado';
}

function formatInformedAt(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

@Component({
  selector: 'app-unimed-page',
  standalone: true,
  imports: [],
  template: `
    <section class="page unimed-page">
      <h2>Unimed</h2>
      <p class="lead">Lembrete mensal do comprovante informado à empresa.</p>

      @if (store.ensureError(); as ensureErr) {
        <p class="error" role="alert">{{ ensureErr }}</p>
      }
      @if (store.mutationError(); as err) {
        <p class="error" role="alert">{{ err }}</p>
      }

      @if (store.current(); as current) {
        <article class="hero" [attr.data-status]="current.status">
          <p class="eyebrow">Mês atual</p>
          <h3>{{ monthLabel(current.yearMonth) }}</h3>
          <p class="status-chip">{{ statusLabel(current.status) }}</p>
          @if (current.status === 'informed' && current.informedAt) {
            <p class="when">Informado em {{ formatInformedAt(current.informedAt) }}</p>
          } @else if (current.status === 'pending') {
            <p class="when">O comprovante deste mês ainda não foi informado à empresa.</p>
          }
          <div class="actions">
            @if (current.status === 'pending') {
              <button
                type="button"
                class="primary"
                [disabled]="store.busy()"
                (click)="store.inform(current.id)"
              >
                Marquei como informado
              </button>
            } @else if (current.status === 'informed') {
              <button type="button" [disabled]="store.busy()" (click)="store.undo(current.id)">
                Desfazer
              </button>
            }
          </div>
        </article>
      } @else {
        <p class="muted">Não foi possível carregar o mês atual.</p>
      }

      <section class="history">
        <h3>Meses anteriores</h3>
        @if (store.history().length === 0) {
          <p class="muted">Nenhum mês anterior ainda</p>
        } @else {
          <ul>
            @for (row of store.history(); track row.id) {
              <li [attr.data-status]="row.status">
                <div>
                  <strong>{{ monthLabel(row.yearMonth) }}</strong>
                  <span>{{ statusLabel(row.status) }}</span>
                  @if (row.status === 'informed' && row.informedAt) {
                    <small>{{ formatInformedAt(row.informedAt) }}</small>
                  }
                </div>
                <div class="actions">
                  @if (row.status === 'not_informed') {
                    <button
                      type="button"
                      class="primary"
                      [disabled]="store.busy()"
                      (click)="store.inform(row.id)"
                    >
                      Marquei como informado
                    </button>
                  } @else if (row.status === 'informed') {
                    <button type="button" [disabled]="store.busy()" (click)="store.undo(row.id)">
                      Desfazer
                    </button>
                  }
                </div>
              </li>
            }
          </ul>
        }
      </section>
    </section>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }

    .unimed-page {
      max-width: none;
      width: 100%;
      animation: none;
    }

    .lead {
      color: var(--ink-soft);
      margin-top: -0.25rem;
    }

    .error {
      color: var(--danger);
      font-weight: 600;
    }

    .muted {
      color: var(--ink-muted);
    }

    .hero {
      margin-top: 1.25rem;
      padding: 1.5rem 1.45rem 1.35rem;
      border-radius: var(--radius);
      border: 1px solid var(--line);
      background: var(--surface);
      box-shadow: var(--shadow-soft);
    }

    .hero[data-status='pending'] {
      border-color: rgba(198, 40, 40, 0.45);
      background:
        radial-gradient(120% 80% at 100% 0%, rgba(198, 40, 40, 0.16), transparent 55%),
        var(--surface-strong);
      box-shadow: 0 18px 40px rgba(198, 40, 40, 0.12);
    }

    .hero[data-status='informed'] {
      border-color: rgba(15, 124, 120, 0.35);
      background:
        radial-gradient(120% 80% at 100% 0%, rgba(15, 124, 120, 0.14), transparent 55%),
        var(--surface-strong);
    }

    .eyebrow {
      margin: 0;
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--ink-muted);
    }

    .hero h3 {
      margin: 0.2rem 0 0.65rem;
      font-family: var(--font-display);
      font-size: 2rem;
      letter-spacing: -0.04em;
    }

    .status-chip {
      display: inline-flex;
      margin: 0;
      padding: 0.28rem 0.7rem;
      border-radius: 999px;
      font-weight: 800;
      font-size: 0.82rem;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }

    .hero[data-status='pending'] .status-chip {
      background: var(--danger);
      color: #fff;
    }

    .hero[data-status='informed'] .status-chip {
      background: rgba(15, 124, 120, 0.16);
      color: var(--teal-deep);
    }

    .when {
      margin: 0.75rem 0 0;
      color: var(--ink-soft);
    }

    .actions {
      margin-top: 1.1rem;
      display: flex;
      flex-wrap: wrap;
      gap: 0.65rem;
    }

    button {
      padding: 0.55rem 0.95rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--line-strong);
      background: var(--surface-strong);
      font-weight: 600;
      color: var(--ink);
      cursor: pointer;
    }

    button:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    button.primary {
      background: linear-gradient(145deg, var(--teal), var(--teal-deep));
      border-color: transparent;
      color: white;
    }

    .hero[data-status='pending'] button.primary {
      background: linear-gradient(145deg, #d32f2f, #b71c1c);
    }

    .history {
      margin-top: 2rem;
    }

    .history h3 {
      font-family: var(--font-display);
      font-size: 1.1rem;
      margin: 0 0 0.75rem;
    }

    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }

    li {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      padding: 0.9rem 1rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--line);
      background: var(--surface);
    }

    li[data-status='not_informed'] {
      border-color: rgba(154, 103, 0, 0.35);
    }

    li div {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    li span {
      font-weight: 700;
      font-size: 0.85rem;
    }

    li[data-status='not_informed'] span {
      color: var(--warning);
    }

    li[data-status='informed'] span {
      color: var(--teal-deep);
    }

    li small {
      color: var(--ink-muted);
    }
  `,
})
export class UnimedPageComponent {
  constructor(readonly store: UnimedReminderStore) {}

  monthLabel = monthLabel;
  statusLabel = statusLabel;
  formatInformedAt = formatInformedAt;
}

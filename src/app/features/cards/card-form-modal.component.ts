import {
  Component,
  ElementRef,
  OnInit,
  afterNextRender,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Card } from '../../../../shared/models';
import { CardsApi } from '../../core/api/cards.api';
import { UI_COLOR_PALETTE } from '../../shared/color-palette';

@Component({
  selector: 'app-card-form-modal',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="backdrop" (click)="cancel()" role="presentation"></div>
    <div
      class="dialog"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="isEdit() ? 'Editar cartão' : 'Novo cartão'"
      (click)="$event.stopPropagation()"
    >
      <header class="dialog-head">
        <h3>{{ isEdit() ? 'Editar cartão' : 'Novo cartão' }}</h3>
        <button type="button" class="close" (click)="cancel()" aria-label="Fechar">×</button>
      </header>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      <form class="form" (ngSubmit)="save()">
        <label>
          Nome
          <input #nameInput name="name" [(ngModel)]="name" required />
        </label>
        <label>
          Limite da fatura
          <input
            name="invoiceLimit"
            type="number"
            step="0.01"
            [(ngModel)]="invoiceLimit"
            required
          />
        </label>
        <label>
          Dia de vencimento
          <input name="dueDay" type="number" min="1" max="31" [(ngModel)]="dueDay" required />
        </label>
        <label>
          Dia de virada
          <input
            name="closingDay"
            type="number"
            min="1"
            max="31"
            [(ngModel)]="closingDay"
            required
          />
        </label>

        <fieldset class="color-field">
          <legend>Cor (opcional)</legend>
          <div class="palette" role="listbox" aria-label="Cores">
            <button
              type="button"
              class="swatch-btn none"
              role="option"
              [attr.aria-selected]="color === ''"
              [class.selected]="color === ''"
              title="Sem cor"
              (click)="selectColor('')"
            >
              <span class="slash" aria-hidden="true"></span>
            </button>
            @for (c of colors; track c) {
              <button
                type="button"
                class="swatch-btn"
                role="option"
                [attr.aria-selected]="color === c"
                [class.selected]="color === c"
                [style.background]="c"
                [title]="c"
                (click)="selectColor(c)"
              ></button>
            }
            @if (customColor(); as custom) {
              <button
                type="button"
                class="swatch-btn selected"
                role="option"
                aria-selected="true"
                [style.background]="custom"
                title="Cor atual"
                (click)="selectColor(custom)"
              ></button>
            }
          </div>
        </fieldset>

        <div class="actions">
          <button type="submit" class="primary" [disabled]="saving()">
            {{ isEdit() ? 'Salvar' : 'Criar' }}
          </button>
          <button type="button" (click)="cancel()">Cancelar</button>
        </div>
      </form>
    </div>
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: grid;
      place-items: center;
      padding: 1.25rem;
    }
    .backdrop {
      position: absolute;
      inset: 0;
      background: rgba(16, 42, 67, 0.62);
    }
    .dialog {
      position: relative;
      z-index: 1;
      width: min(32rem, 100%);
      max-height: min(90vh, 44rem);
      overflow: auto;
      padding: 1.35rem 1.4rem 1.4rem;
      border-radius: 16px;
      background: #ffffff;
      border: 1px solid rgba(16, 42, 67, 0.1);
      box-shadow:
        0 24px 48px rgba(16, 42, 67, 0.22),
        0 2px 8px rgba(16, 42, 67, 0.08);
      color: var(--ink);
    }
    .dialog-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 1rem;
      padding-bottom: 0.85rem;
      border-bottom: 1px solid rgba(16, 42, 67, 0.08);
    }
    .dialog-head h3 {
      margin: 0;
      font-family: var(--font-display);
      font-size: 1.25rem;
      letter-spacing: -0.02em;
    }
    .close {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.1rem;
      height: 2.1rem;
      padding: 0;
      font-size: 1.4rem;
      line-height: 1;
      border: 1px solid transparent;
      border-radius: 10px;
      background: rgba(16, 42, 67, 0.04);
      color: var(--ink-muted);
      cursor: pointer;
    }
    .close:hover {
      background: rgba(16, 42, 67, 0.08);
      color: var(--ink);
    }
    .dialog .form {
      padding: 0;
      margin: 0;
      border: none;
      background: transparent;
      box-shadow: none;
    }
    .color-field {
      margin: 0.35rem 0 0;
      padding: 0;
      border: none;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
    }
    .color-field legend {
      padding: 0;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--ink-soft);
    }
    .palette {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(2.15rem, 1fr));
      gap: 0.5rem;
    }
    .swatch-btn {
      width: 100%;
      aspect-ratio: 1;
      min-height: 2.15rem;
      padding: 0;
      border-radius: 8px;
      border: 2px solid transparent;
      box-shadow: inset 0 0 0 1px rgba(16, 42, 67, 0.18);
      cursor: pointer;
    }
    .swatch-btn.selected {
      border-color: var(--ink);
      box-shadow:
        0 0 0 2px rgba(255, 255, 255, 0.95),
        0 0 0 4px rgba(16, 42, 67, 0.35);
    }
    .swatch-btn.none {
      position: relative;
      background: #fff;
      overflow: hidden;
    }
    .swatch-btn.none .slash {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        to top right,
        transparent calc(50% - 1px),
        #c62828 50%,
        transparent calc(50% + 1px)
      );
    }
    .dialog .actions {
      margin-top: 0.5rem;
      padding-top: 0.85rem;
      border-top: 1px solid rgba(16, 42, 67, 0.08);
    }
  `,
})
export class CardFormModalComponent implements OnInit {
  readonly card = input<Card | null>(null);

  readonly closed = output<void>();
  readonly saved = output<void>();

  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly colors = UI_COLOR_PALETTE;

  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  name = '';
  invoiceLimit = 0;
  dueDay = 10;
  closingDay = 1;
  color = '';

  constructor(private readonly api: CardsApi) {
    afterNextRender(() => this.nameInput()?.nativeElement.focus());
  }

  isEdit(): boolean {
    return this.card() != null;
  }

  ngOnInit(): void {
    const card = this.card();
    if (card) {
      this.name = card.name;
      this.invoiceLimit = card.invoiceLimit;
      this.dueDay = card.dueDay;
      this.closingDay = card.closingDay;
      this.color = card.color ?? '';
    }
  }

  selectColor(value: string): void {
    this.color = value;
  }

  customColor(): string | null {
    if (!this.color) return null;
    return (UI_COLOR_PALETTE as readonly string[]).includes(this.color) ? null : this.color;
  }

  cancel(): void {
    this.closed.emit();
  }

  async save(): Promise<void> {
    this.error.set(null);
    this.saving.set(true);
    const payload = {
      name: this.name.trim(),
      invoiceLimit: Number(this.invoiceLimit),
      dueDay: Number(this.dueDay),
      closingDay: Number(this.closingDay),
      color: this.color.trim() === '' ? null : this.color.trim(),
    };
    const existing = this.card();
    const result = existing
      ? await this.api.update(existing.id, payload)
      : await this.api.create(payload);
    this.saving.set(false);
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    this.saved.emit();
  }
}

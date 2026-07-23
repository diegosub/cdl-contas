import { Component } from '@angular/core';

@Component({
  selector: 'app-card-statement-page',
  standalone: true,
  template: `<section class="page"><h2>Extrato</h2><p>Em breve.</p></section>`,
  styles: `
    .page {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      max-width: 720px;
    }
  `,
})
export class CardStatementPageComponent {}

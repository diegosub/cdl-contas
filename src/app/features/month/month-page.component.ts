import { Component } from '@angular/core';

@Component({
  selector: 'app-month-page',
  standalone: true,
  template: `<section class="page"><h2>Mês</h2><p>Em breve.</p></section>`,
  styles: `
    .page {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      max-width: 720px;
    }
  `,
})
export class MonthPageComponent {}

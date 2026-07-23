import { Component } from '@angular/core';

@Component({
  selector: 'app-dashboards-page',
  standalone: true,
  template: `<section class="page"><h2>Dashboards</h2><p>Em breve.</p></section>`,
  styles: `
    .page {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      max-width: 720px;
    }
  `,
})
export class DashboardsPageComponent {}

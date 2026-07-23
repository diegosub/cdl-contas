import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthApi } from '../core/api/auth.api';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <header>
        <strong>Syscong</strong>
        <nav>
          <a routerLink="/categories" routerLinkActive="active">Categorias</a>
          <a routerLink="/accounts" routerLinkActive="active">Contas</a>
          <a routerLink="/cards" routerLinkActive="active">Cartões</a>
          <a routerLink="/expenses" routerLinkActive="active">Despesas</a>
          <a routerLink="/month" routerLinkActive="active">Mês</a>
          <a routerLink="/dashboards" routerLinkActive="active">Dashboards</a>
        </nav>
        <button type="button" (click)="logout()">Sair</button>
      </header>
      <main>
        <router-outlet />
      </main>
    </div>
  `,
  styles: `
    .shell {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    header {
      display: flex;
      align-items: center;
      gap: 1.5rem;
      padding: 0.75rem 1.25rem;
      border-bottom: 1px solid #ddd;
    }
    nav {
      display: flex;
      gap: 1rem;
      flex: 1;
    }
    a {
      text-decoration: none;
      color: #333;
    }
    a.active {
      font-weight: 600;
      text-decoration: underline;
    }
    main {
      padding: 1.25rem;
    }
    button {
      cursor: pointer;
    }
  `,
})
export class ShellLayoutComponent {
  constructor(
    private readonly authApi: AuthApi,
    private readonly router: Router,
  ) {}

  async logout(): Promise<void> {
    await this.authApi.logout();
    await this.router.navigateByUrl('/login');
  }
}

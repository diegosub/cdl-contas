import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthApi } from '../core/api/auth.api';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <aside class="rail">
        <div class="brand">
          <span class="mark" aria-hidden="true"></span>
          <div>
            <strong>Syscong</strong>
            <small>Controle de gastos</small>
          </div>
        </div>

        <nav>
          <a routerLink="/month" routerLinkActive="active">Mês</a>
          <a routerLink="/dashboards" routerLinkActive="active">Dashboards</a>
          <a routerLink="/expenses" routerLinkActive="active">Despesas</a>
          <a routerLink="/categories" routerLinkActive="active">Categorias</a>
          <a routerLink="/accounts" routerLinkActive="active">Contas</a>
          <a routerLink="/cards" routerLinkActive="active">Cartões</a>
        </nav>

        <button type="button" class="logout" (click)="logout()">Sair</button>
      </aside>

      <main class="content">
        <router-outlet />
      </main>
    </div>
  `,
  styles: `
    .shell {
      min-height: 100vh;
      display: grid;
      grid-template-columns: var(--sidebar-w) 1fr;
    }

    .rail {
      position: sticky;
      top: 0;
      height: 100vh;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
      padding: 1.35rem 1rem 1.1rem;
      border-right: 1px solid var(--line);
      background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.72) 0%,
        rgba(243, 247, 244, 0.55) 100%
      );
      backdrop-filter: blur(14px);
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.35rem 0.45rem;
      animation: brandIn 0.55s var(--ease) both;
    }

    .mark {
      width: 2.35rem;
      height: 2.35rem;
      border-radius: 12px;
      background:
        linear-gradient(145deg, var(--teal) 0%, var(--teal-deep) 55%, var(--amber) 130%);
      box-shadow: 0 10px 22px rgba(15, 124, 120, 0.28);
    }

    .brand strong {
      display: block;
      font-family: var(--font-display);
      font-size: 1.2rem;
      font-weight: 800;
      letter-spacing: -0.04em;
      line-height: 1.1;
    }

    .brand small {
      color: var(--ink-muted);
      font-size: 0.75rem;
    }

    nav {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      flex: 1;
    }

    nav a {
      position: relative;
      text-decoration: none;
      padding: 0.65rem 0.85rem;
      border-radius: var(--radius-sm);
      color: var(--ink-soft);
      font-weight: 600;
      font-size: 0.95rem;
      transition:
        background 0.18s var(--ease),
        color 0.18s var(--ease),
        transform 0.18s var(--ease);
    }

    nav a:hover {
      background: rgba(15, 124, 120, 0.08);
      color: var(--ink);
      transform: translateX(2px);
    }

    nav a.active {
      background: rgba(15, 124, 120, 0.14);
      color: var(--teal-deep);
    }

    nav a.active::before {
      content: '';
      position: absolute;
      left: 0;
      top: 20%;
      bottom: 20%;
      width: 3px;
      border-radius: 999px;
      background: linear-gradient(180deg, var(--teal), var(--amber));
    }

    .logout {
      padding: 0.55rem 0.85rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--line-strong);
      background: transparent;
      font-weight: 600;
      color: var(--ink-soft);
      transition:
        border-color 0.18s var(--ease),
        color 0.18s var(--ease),
        background 0.18s var(--ease);
    }

    .logout:hover {
      border-color: var(--danger);
      color: var(--danger);
      background: rgba(198, 40, 40, 0.05);
    }

    .content {
      padding: 1.75rem 2rem 2.5rem;
      min-width: 0;
    }

    @media (max-width: 860px) {
      .shell {
        grid-template-columns: 1fr;
      }

      .rail {
        position: relative;
        height: auto;
        border-right: none;
        border-bottom: 1px solid var(--line);
      }

      nav {
        flex-direction: row;
        flex-wrap: wrap;
      }

      nav a.active::before {
        display: none;
      }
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

import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthApi } from '../../core/api/auth.api';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <main class="stage">
      <div class="glow glow-a" aria-hidden="true"></div>
      <div class="glow glow-b" aria-hidden="true"></div>

      <section class="panel">
        <p class="eyebrow">Offline · pessoal</p>
        <h1>Syscong</h1>
        <p class="lede">Seu controle de gastos, direto na máquina — sem nuvem e sem ruído.</p>

        <form (ngSubmit)="onSubmit()">
          <label>
            Usuário
            <input name="username" [(ngModel)]="username" autocomplete="username" required />
          </label>
          <label>
            Senha
            <input
              name="password"
              type="password"
              [(ngModel)]="password"
              autocomplete="current-password"
              required
            />
          </label>
          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          }
          <button type="submit" [disabled]="submitting()">Entrar</button>
        </form>
      </section>
    </main>
  `,
  styles: `
    .stage {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 2rem 1.25rem;
      position: relative;
      overflow: hidden;
    }

    .glow {
      position: absolute;
      border-radius: 50%;
      filter: blur(40px);
      pointer-events: none;
      animation: drift 10s ease-in-out infinite alternate;
    }

    .glow-a {
      width: 28rem;
      height: 28rem;
      left: -8rem;
      top: -6rem;
      background: rgba(15, 124, 120, 0.35);
    }

    .glow-b {
      width: 22rem;
      height: 22rem;
      right: -6rem;
      bottom: -4rem;
      background: rgba(232, 163, 23, 0.28);
      animation-delay: -3s;
    }

    .panel {
      position: relative;
      width: min(100%, 26rem);
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
      animation: brandIn 0.6s var(--ease) both;
    }

    .eyebrow {
      margin: 0;
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--teal-deep);
    }

    h1 {
      font-size: clamp(2.8rem, 8vw, 3.6rem);
      font-weight: 800;
      letter-spacing: -0.05em;
      line-height: 0.95;
      background: linear-gradient(120deg, var(--ink) 20%, var(--teal-deep) 80%);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }

    .lede {
      margin: 0 0 0.5rem;
      color: var(--ink-soft);
      font-size: 1.05rem;
      max-width: 22rem;
    }

    form {
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
      margin-top: 0.35rem;
    }

    button[type='submit'] {
      margin-top: 0.35rem;
      padding: 0.75rem 1rem;
      font-size: 1rem;
    }

    @keyframes drift {
      from {
        transform: translate3d(0, 0, 0) scale(1);
      }
      to {
        transform: translate3d(18px, 12px, 0) scale(1.06);
      }
    }
  `,
})
export class LoginPageComponent {
  username = '';
  password = '';
  readonly error = signal<string | null>(null);
  readonly submitting = signal(false);

  constructor(
    private readonly authApi: AuthApi,
    private readonly router: Router,
  ) {}

  async onSubmit(): Promise<void> {
    this.error.set(null);
    this.submitting.set(true);
    try {
      const result = await this.authApi.login(this.username, this.password);
      if (result.ok && result.data.ok) {
        await this.router.navigateByUrl('/month');
        return;
      }
      if (!result.ok) {
        this.error.set(result.error.message);
      } else {
        this.error.set('Usuário ou senha inválidos');
      }
    } catch {
      this.error.set('Falha ao autenticar');
    } finally {
      this.submitting.set(false);
    }
  }
}

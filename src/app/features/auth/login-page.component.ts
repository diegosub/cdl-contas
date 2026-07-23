import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthApi } from '../../core/api/auth.api';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <main class="login">
      <h1>Syscong</h1>
      <p>Entre com suas credenciais</p>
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
    </main>
  `,
  styles: `
    .login {
      max-width: 360px;
      margin: 4rem auto;
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    form {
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
    button {
      padding: 0.6rem 1rem;
      font-size: 1rem;
      cursor: pointer;
    }
    .error {
      color: #b00020;
      margin: 0;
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
        await this.router.navigateByUrl('/categories');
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

import { Component, OnInit, signal } from '@angular/core';
import type { BackupStatus } from '../../../../shared/ipc/contracts';
import { BackupApi } from '../../core/api/backup.api';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [],
  template: `
    <section class="page settings-page">
      <h2>Configurações</h2>
      <p class="lead">Backup e restauração da base de dados para usar o Scong em outros dispositivos.</p>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
      @if (success()) {
        <p class="success" role="status">{{ success() }}</p>
      }

      <div class="panel">
        <h3>Pasta de backup</h3>
        @if (status()?.backupFolderPath; as folder) {
          <p class="path">{{ folder }}</p>
        } @else {
          <p class="muted">Nenhuma pasta configurada ainda.</p>
        }

        <div class="actions">
          <button type="button" (click)="chooseFolder()" [disabled]="busy()">Escolher pasta</button>
          <button type="button" (click)="openFolder()" [disabled]="busy() || !status()?.backupFolderPath">
            Abrir pasta
          </button>
        </div>
      </div>

      <div class="panel">
        <h3>Backup manual</h3>
        <p class="muted last-backup">
          @if (status()?.lastBackupAt; as last) {
            Último backup: {{ formatDate(last) }}
          } @else {
            Nenhum backup realizado ainda
          }
        </p>
        <button
          type="button"
          class="primary"
          (click)="runBackup()"
          [disabled]="busy() || !status()?.backupFolderPath"
          [title]="!status()?.backupFolderPath ? 'Configure a pasta de backup primeiro' : ''"
        >
          Fazer backup agora
        </button>
      </div>

      <div class="panel">
        <h3>Restaurar backup</h3>
        <p class="muted">
          Selecione um arquivo <code>.sqlite</code> gerado pelo Scong. Todos os dados atuais serão
          substituídos.
        </p>

        @if (pendingRestorePath(); as restorePath) {
          <div class="confirm" role="alertdialog" aria-labelledby="restore-confirm-title">
            <p id="restore-confirm-title">
              <strong>Confirmar substituição</strong><br />
              O arquivo <code>{{ restorePath }}</code> substituirá permanentemente todos os dados
              atuais. Deseja continuar?
            </p>
            <div class="actions">
              <button type="button" class="danger" (click)="confirmRestore()" [disabled]="busy()">
                Confirmar substituição
              </button>
              <button type="button" (click)="cancelRestore()" [disabled]="busy()">Cancelar</button>
            </div>
          </div>
        } @else {
          <button type="button" (click)="pickRestoreFile()" [disabled]="busy()">Restaurar backup</button>
        }
      </div>
    </section>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }

    .settings-page {
      max-width: none;
      width: 100%;
      animation: none;
    }

    .lead {
      color: var(--ink-soft);
      margin-top: -0.25rem;
    }

    .panel {
      margin-top: 1.5rem;
      padding: 1.25rem 1.35rem;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      background: var(--surface);
      box-shadow: var(--shadow-soft);
    }

    .panel h3 {
      margin: 0 0 0.75rem;
      font-family: var(--font-display);
      font-size: 1.05rem;
    }

    .path {
      word-break: break-all;
      font-family: ui-monospace, monospace;
      font-size: 0.9rem;
      margin: 0 0 1rem;
    }

    .muted {
      color: var(--ink-muted);
      margin: 0 0 1rem;
    }

    .last-backup {
      margin-bottom: 0.85rem;
    }

    .actions {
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

    button.danger {
      background: rgba(198, 40, 40, 0.08);
      border-color: var(--danger);
      color: var(--danger);
    }

    .confirm {
      padding: 1rem;
      border-radius: var(--radius-sm);
      border: 1px solid rgba(198, 40, 40, 0.35);
      background: rgba(198, 40, 40, 0.04);
    }

    .confirm p {
      margin: 0 0 1rem;
      line-height: 1.5;
    }

    .error {
      color: var(--danger);
    }

    .success {
      color: var(--teal-deep);
    }

    code {
      font-family: ui-monospace, monospace;
      font-size: 0.88em;
    }
  `,
})
export class SettingsPageComponent implements OnInit {
  readonly status = signal<BackupStatus | null>(null);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);
  readonly busy = signal(false);
  readonly pendingRestorePath = signal<string | null>(null);

  constructor(private readonly backupApi: BackupApi) {}

  async ngOnInit(): Promise<void> {
    await this.loadStatus();
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleString('pt-BR');
  }

  async chooseFolder(): Promise<void> {
    this.clearMessages();
    this.busy.set(true);
    try {
      const result = await this.backupApi.chooseFolder();
      if (!result.ok) {
        this.error.set(result.error.message);
        return;
      }
      if (result.data.canceled) return;
      this.status.set(result.data.status);
      this.success.set('Pasta de backup configurada.');
    } finally {
      this.busy.set(false);
    }
  }

  async openFolder(): Promise<void> {
    this.clearMessages();
    this.busy.set(true);
    try {
      const result = await this.backupApi.openBackupFolder();
      if (!result.ok) {
        this.error.set(result.error.message);
      }
    } finally {
      this.busy.set(false);
    }
  }

  async runBackup(): Promise<void> {
    this.clearMessages();
    this.busy.set(true);
    try {
      const result = await this.backupApi.createBackup();
      if (!result.ok) {
        this.error.set(result.error.message);
        return;
      }
      this.success.set(`Backup criado: ${result.data.fileName}`);
      await this.loadStatus();
    } finally {
      this.busy.set(false);
    }
  }

  async pickRestoreFile(): Promise<void> {
    this.clearMessages();
    this.pendingRestorePath.set(null);
    this.busy.set(true);
    try {
      const result = await this.backupApi.chooseRestoreFile();
      if (!result.ok) {
        this.error.set(this.restoreErrorMessage(result.error.code, result.error.message));
        return;
      }
      if (result.data.canceled) return;
      this.pendingRestorePath.set(result.data.filePath);
    } finally {
      this.busy.set(false);
    }
  }

  cancelRestore(): void {
    this.pendingRestorePath.set(null);
  }

  async confirmRestore(): Promise<void> {
    const filePath = this.pendingRestorePath();
    if (!filePath) return;

    this.clearMessages();
    this.busy.set(true);
    try {
      const result = await this.backupApi.executeRestore({ filePath });
      if (!result.ok) {
        this.error.set(this.restoreErrorMessage(result.error.code, result.error.message));
        this.pendingRestorePath.set(null);
        return;
      }
      this.success.set('Restauração concluída. O aplicativo será reiniciado…');
    } finally {
      this.busy.set(false);
    }
  }

  private restoreErrorMessage(code: string, fallback: string): string {
    switch (code) {
      case 'RESTORE_SAME_FILE':
        return 'O arquivo selecionado é o mesmo banco de dados atualmente em uso.';
      case 'RESTORE_INVALID_FILE':
        return 'Arquivo inválido. Selecione um backup Scong (.sqlite).';
      case 'RESTORE_SCHEMA_TOO_NEW':
        return 'Este backup requer uma versão mais recente do Scong. Atualize o app antes de restaurar.';
      case 'RESTORE_FAILED':
        return 'Falha ao restaurar. A base original foi mantida.';
      default:
        return fallback;
    }
  }

  private async loadStatus(): Promise<void> {
    const result = await this.backupApi.getStatus();
    if (result.ok) {
      this.status.set(result.data);
    }
  }

  private clearMessages(): void {
    this.error.set(null);
    this.success.set(null);
  }
}

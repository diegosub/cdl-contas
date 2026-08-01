import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseGateway } from '../db/database-gateway';
import { DomainError } from '../domain/errors';
import { CURRENT_SCHEMA_VERSION } from '../db/migrations/index';
import type { BackupConfig, BackupConfigStore } from './backup-config-store';
import { buildBackupFileName } from './backup-filename';
import { inspectSqliteFile, isSqliteHeader } from './sqlite-file-validator';

export interface BackupServiceOptions {
  dbPath: string;
}

export interface BackupCreateResult {
  fileName: string;
  filePath: string;
}

export class BackupService {
  private readonly dbPath: string;

  constructor(
    private readonly gateway: DatabaseGateway,
    private readonly configStore: BackupConfigStore,
    opts: BackupServiceOptions,
  ) {
    this.dbPath = opts.dbPath;
  }

  getStatus(): BackupConfig {
    return this.configStore.get();
  }

  setBackupFolder(folderPath: string): BackupConfig {
    this.configStore.setBackupFolder(folderPath);
    return this.getStatus();
  }

  async createBackup(now: Date = new Date()): Promise<BackupCreateResult> {
    const { backupFolderPath } = this.configStore.get();
    if (!backupFolderPath) {
      throw new DomainError('BACKUP_NO_FOLDER', 'Nenhuma pasta de backup configurada');
    }
    this.assertFolderWritable(backupFolderPath);

    const fileName = buildBackupFileName('backup', now);
    const filePath = path.join(backupFolderPath, fileName);
    await this.gateway.getDb().backup(filePath);

    this.configStore.setLastBackupAt(now.toISOString());
    return { fileName, filePath };
  }

  validateRestoreFile(filePath: string): { userVersion: number } {
    if (path.resolve(filePath) === path.resolve(this.dbPath)) {
      throw new DomainError(
        'RESTORE_SAME_FILE',
        'O arquivo selecionado é o mesmo banco de dados atualmente em uso',
      );
    }
    if (!fs.existsSync(filePath)) {
      throw new DomainError('RESTORE_INVALID_FILE', `Arquivo não encontrado: ${filePath}`);
    }
    if (!isSqliteHeader(filePath)) {
      throw new DomainError(
        'RESTORE_INVALID_FILE',
        'O arquivo selecionado não é um banco de dados SQLite válido',
      );
    }

    let userVersion: number;
    let hasCoreTables: boolean;
    try {
      ({ userVersion, hasCoreTables } = inspectSqliteFile(filePath));
    } catch {
      throw new DomainError(
        'RESTORE_INVALID_FILE',
        'O arquivo selecionado não é um banco de dados SQLite válido',
      );
    }
    if (!hasCoreTables) {
      throw new DomainError(
        'RESTORE_INVALID_FILE',
        'O arquivo selecionado não contém as tabelas do Syscong',
      );
    }
    if (userVersion > CURRENT_SCHEMA_VERSION) {
      throw new DomainError(
        'RESTORE_SCHEMA_TOO_NEW',
        'É necessário atualizar o Syscong antes de restaurar este arquivo',
      );
    }

    return { userVersion };
  }

  private assertFolderWritable(folderPath: string): void {
    try {
      fs.accessSync(folderPath, fs.constants.W_OK);
    } catch {
      throw new DomainError(
        'BACKUP_FOLDER_UNAVAILABLE',
        `Pasta de backup indisponível ou sem permissão de escrita: ${folderPath}`,
      );
    }
  }
}

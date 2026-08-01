import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseGateway } from '../db/database-gateway';
import { DomainError } from '../domain/errors';
import type { BackupConfig, BackupConfigStore } from './backup-config-store';
import { buildBackupFileName } from './backup-filename';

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

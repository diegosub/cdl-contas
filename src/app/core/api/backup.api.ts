import { Injectable } from '@angular/core';
import type { BackupRestoreInput } from '../../../../shared/ipc/contracts';
import type { IpcResult } from '../../../../shared/ipc/result';
import type {
  BackupChooseFolderResult,
  BackupChooseRestoreFileResult,
  BackupCreateResult,
  BackupStatus,
} from '../../../../shared/ipc/contracts';

@Injectable({ providedIn: 'root' })
export class BackupApi {
  getStatus(): Promise<IpcResult<BackupStatus>> {
    return window.syscongApi.backup.getStatus();
  }

  chooseFolder(): Promise<IpcResult<BackupChooseFolderResult>> {
    return window.syscongApi.backup.chooseFolder();
  }

  createBackup(): Promise<IpcResult<BackupCreateResult>> {
    return window.syscongApi.backup.createBackup();
  }

  chooseRestoreFile(): Promise<IpcResult<BackupChooseRestoreFileResult>> {
    return window.syscongApi.backup.chooseRestoreFile();
  }

  executeRestore(input: BackupRestoreInput): Promise<IpcResult<{ ok: true }>> {
    return window.syscongApi.backup.executeRestore(input);
  }

  openBackupFolder(): Promise<IpcResult<{ ok: true }>> {
    return window.syscongApi.backup.openBackupFolder();
  }
}

import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import type { BackupRestoreInput } from '../../../shared/ipc/contracts';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail, ok } from '../../../shared/ipc/result';
import type { BackupService } from '../backup/backup.service';
import { DomainError } from '../domain/errors';
import type { AuthService } from '../services/auth.service';

function requireAuth(auth: AuthService): string | null {
  if (!auth.isAuthenticated()) {
    return 'Autenticação necessária';
  }
  return null;
}

function toFail(err: unknown, fallbackCode: string, fallbackMessage: string) {
  if (err instanceof DomainError) {
    return fail(err.code, err.message);
  }
  const message = err instanceof Error ? err.message : fallbackMessage;
  return fail(fallbackCode, message);
}

function openDialog(
  event: Electron.IpcMainInvokeEvent,
  options: Electron.OpenDialogOptions,
): Promise<Electron.OpenDialogReturnValue> {
  const win =
    BrowserWindow.fromWebContents(event.sender) ?? BrowserWindow.getFocusedWindow() ?? undefined;
  if (win) {
    return dialog.showOpenDialog(win, options);
  }
  return dialog.showOpenDialog(options);
}

export function registerBackupIpc(auth: AuthService, backup: BackupService): void {
  ipcMain.handle(IpcChannels.backup.getStatus, () => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(backup.getStatus());
    } catch (err) {
      return toFail(err, 'BACKUP_ERROR', 'Falha ao obter status de backup');
    }
  });

  ipcMain.handle(IpcChannels.backup.chooseFolder, async (event) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      const result = await openDialog(event, {
        properties: ['openDirectory', 'createDirectory'],
        title: 'Escolher pasta de backup',
      });
      if (result.canceled || result.filePaths.length === 0) {
        return ok({ canceled: true as const });
      }
      const status = backup.setBackupFolder(result.filePaths[0]!);
      return ok({ canceled: false as const, status });
    } catch (err) {
      return toFail(err, 'BACKUP_ERROR', 'Falha ao escolher pasta de backup');
    }
  });

  ipcMain.handle(IpcChannels.backup.createBackup, async () => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(await backup.createBackup());
    } catch (err) {
      return toFail(err, 'BACKUP_ERROR', 'Falha ao criar backup');
    }
  });

  ipcMain.handle(IpcChannels.backup.chooseRestoreFile, async (event) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      const result = await openDialog(event, {
        properties: ['openFile'],
        title: 'Restaurar backup',
        filters: [
          { name: 'Backup Syscong', extensions: ['sqlite'] },
          { name: 'Todos os arquivos', extensions: ['*'] },
        ],
      });
      if (result.canceled || result.filePaths.length === 0) {
        return ok({ canceled: true as const });
      }
      const filePath = result.filePaths[0]!;
      backup.validateRestoreFile(filePath);
      return ok({ canceled: false as const, filePath });
    } catch (err) {
      return toFail(err, 'BACKUP_ERROR', 'Falha ao selecionar arquivo de backup');
    }
  });

  ipcMain.handle(IpcChannels.backup.executeRestore, async (_event, input: BackupRestoreInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      await backup.restore(input.filePath);
      setImmediate(() => {
        app.relaunch();
        app.exit(0);
      });
      return ok({ ok: true as const });
    } catch (err) {
      return toFail(err, 'BACKUP_ERROR', 'Falha ao restaurar backup');
    }
  });

  ipcMain.handle(IpcChannels.backup.openBackupFolder, async () => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      const { backupFolderPath } = backup.getStatus();
      if (!backupFolderPath) {
        return fail('BACKUP_NO_FOLDER', 'Nenhuma pasta de backup configurada');
      }
      await shell.openPath(backupFolderPath);
      return ok({ ok: true as const });
    } catch (err) {
      return toFail(err, 'BACKUP_ERROR', 'Falha ao abrir pasta de backup');
    }
  });
}

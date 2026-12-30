import { ipcMain } from 'electron';
import type {
  CategoryCreateInput,
  CategoryUpdateInput,
} from '../../../shared/ipc/contracts';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail, ok } from '../../../shared/ipc/result';
import type { AuthService } from '../services/auth.service';
import type { CategoryService } from '../services/category.service';

function requireAuth(auth: AuthService): string | null {
  if (!auth.isAuthenticated()) {
    return 'Autenticação necessária';
  }
  return null;
}

export function registerCategoriesIpc(auth: AuthService, categories: CategoryService): void {
  ipcMain.handle(IpcChannels.categories.list, () => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(categories.list());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao listar categorias';
      return fail('CATEGORIES_ERROR', message);
    }
  });

  ipcMain.handle(IpcChannels.categories.create, (_event, input: CategoryCreateInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(categories.create(input));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao criar categoria';
      return fail('CATEGORIES_ERROR', message);
    }
  });

  ipcMain.handle(
    IpcChannels.categories.update,
    (_event, id: string, input: CategoryUpdateInput) => {
      const denied = requireAuth(auth);
      if (denied) return fail('AUTH_REQUIRED', denied);
      try {
        return ok(categories.update(id, input));
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Falha ao atualizar categoria';
        return fail('CATEGORIES_ERROR', message);
      }
    },
  );

  ipcMain.handle(IpcChannels.categories.delete, (_event, id: string) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      categories.delete(id);
      return ok(undefined);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao excluir categoria';
      return fail('CATEGORIES_ERROR', message);
    }
  });
}

import { Injectable } from '@angular/core';
import type {
  CategoryCreateInput,
  CategoryUpdateInput,
} from '../../../../shared/ipc/contracts';
import type { Category } from '../../../../shared/models';
import type { IpcResult } from '../../../../shared/ipc/result';

@Injectable({ providedIn: 'root' })
export class CategoriesApi {
  list(): Promise<IpcResult<Category[]>> {
    return window.scongApi.categories.list();
  }

  create(input: CategoryCreateInput): Promise<IpcResult<Category>> {
    return window.scongApi.categories.create(input);
  }

  update(id: string, input: CategoryUpdateInput): Promise<IpcResult<Category>> {
    return window.scongApi.categories.update(id, input);
  }

  delete(id: string): Promise<IpcResult<void>> {
    return window.scongApi.categories.delete(id);
  }
}

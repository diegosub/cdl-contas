import { contextBridge, ipcRenderer } from 'electron';
import { IpcChannels, type SyscongApi } from '../../shared/ipc/contracts';

const api: SyscongApi = {
  auth: {
    login: (input) => ipcRenderer.invoke(IpcChannels.auth.login, input),
    logout: () => ipcRenderer.invoke(IpcChannels.auth.logout),
  },
  categories: {
    list: () => ipcRenderer.invoke(IpcChannels.categories.list),
    create: (input) => ipcRenderer.invoke(IpcChannels.categories.create, input),
    update: (id, input) => ipcRenderer.invoke(IpcChannels.categories.update, id, input),
    delete: (id) => ipcRenderer.invoke(IpcChannels.categories.delete, id),
  },
  accounts: {
    list: () => ipcRenderer.invoke(IpcChannels.accounts.list),
    create: (input) => ipcRenderer.invoke(IpcChannels.accounts.create, input),
    update: (id, input) => ipcRenderer.invoke(IpcChannels.accounts.update, id, input),
    delete: (id) => ipcRenderer.invoke(IpcChannels.accounts.delete, id),
    getLedger: (accountId) => ipcRenderer.invoke(IpcChannels.accounts.getLedger, accountId),
  },
  cards: {
    list: () => ipcRenderer.invoke(IpcChannels.cards.list),
    create: (input) => ipcRenderer.invoke(IpcChannels.cards.create, input),
    update: (id, input) => ipcRenderer.invoke(IpcChannels.cards.update, id, input),
    delete: (id) => ipcRenderer.invoke(IpcChannels.cards.delete, id),
    getStatement: (input) => ipcRenderer.invoke(IpcChannels.cards.getStatement, input),
    payInvoice: (input) => ipcRenderer.invoke(IpcChannels.cards.payInvoice, input),
    unpayInvoice: (input) => ipcRenderer.invoke(IpcChannels.cards.unpayInvoice, input),
  },
  expenses: {
    list: (filter) => ipcRenderer.invoke(IpcChannels.expenses.list, filter),
    create: (input) => ipcRenderer.invoke(IpcChannels.expenses.create, input),
    update: (id, input) => ipcRenderer.invoke(IpcChannels.expenses.update, id, input),
    delete: (id) => ipcRenderer.invoke(IpcChannels.expenses.delete, id),
    markPaid: (input) => ipcRenderer.invoke(IpcChannels.expenses.markPaid, input),
  },
  settings: {
    get: () => ipcRenderer.invoke(IpcChannels.settings.get),
    update: (input) => ipcRenderer.invoke(IpcChannels.settings.update, input),
  },
  monthSummary: {
    get: (input) => ipcRenderer.invoke(IpcChannels.monthSummary.get, input),
  },
  dashboard: {
    lastSixMonths: (input) => ipcRenderer.invoke(IpcChannels.dashboard.lastSixMonths, input),
    categoriesByMonth: (input) =>
      ipcRenderer.invoke(IpcChannels.dashboard.categoriesByMonth, input),
  },
};

contextBridge.exposeInMainWorld('syscongApi', api);

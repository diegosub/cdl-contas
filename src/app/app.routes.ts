import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { LoginPageComponent } from './features/auth/login-page.component';
import { CardsPageComponent } from './features/cards/cards-page.component';
import { CategoriesPageComponent } from './features/categories/categories-page.component';
import { DashboardsPageComponent } from './features/dashboards/dashboards-page.component';
import { MonthPageComponent } from './features/month/month-page.component';
import { SettingsPageComponent } from './features/settings/settings-page.component';
import { UnimedPageComponent } from './features/unimed/unimed-page.component';
import { ShellLayoutComponent } from './layout/shell-layout.component';

export const routes: Routes = [
  { path: 'login', component: LoginPageComponent },
  {
    path: '',
    component: ShellLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'month' },
      { path: 'categories', component: CategoriesPageComponent },
      { path: 'accounts', redirectTo: 'month' },
      { path: 'cards', component: CardsPageComponent },
      { path: 'unimed', component: UnimedPageComponent },
      { path: 'expenses', redirectTo: 'month' },
      { path: 'month', component: MonthPageComponent },
      {
        path: 'month/cards/:cardId',
        redirectTo: ({ params, queryParams }) => {
          const q = new URLSearchParams();
          q.set('cardId', String(params['cardId'] ?? ''));
          if (queryParams['yearMonth']) {
            q.set('yearMonth', String(queryParams['yearMonth']));
          }
          return `/month?${q.toString()}`;
        },
      },
      { path: 'dashboards', component: DashboardsPageComponent },
      { path: 'configuracoes', component: SettingsPageComponent },
    ],
  },
  { path: '**', redirectTo: 'month' },
];

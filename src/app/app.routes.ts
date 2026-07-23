import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { LoginPageComponent } from './features/auth/login-page.component';
import { AccountsPageComponent } from './features/accounts/accounts-page.component';
import { CardsPageComponent } from './features/cards/cards-page.component';
import { CategoriesPageComponent } from './features/categories/categories-page.component';
import { ExpensesPageComponent } from './features/expenses/expenses-page.component';
import { DashboardsPageComponent } from './features/dashboards/dashboards-page.component';
import { CardStatementPageComponent } from './features/month/card-statement/card-statement-page.component';
import { MonthPageComponent } from './features/month/month-page.component';
import { ShellLayoutComponent } from './layout/shell-layout.component';

export const routes: Routes = [
  { path: 'login', component: LoginPageComponent },
  {
    path: '',
    component: ShellLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'month' },
      {
        path: 'categories',
        component: CategoriesPageComponent,
      },
      {
        path: 'accounts',
        component: AccountsPageComponent,
      },
      {
        path: 'cards',
        component: CardsPageComponent,
      },
      {
        path: 'expenses',
        component: ExpensesPageComponent,
      },
      {
        path: 'month',
        component: MonthPageComponent,
      },
      {
        path: 'month/cards/:cardId',
        component: CardStatementPageComponent,
      },
      {
        path: 'dashboards',
        component: DashboardsPageComponent,
      },
    ],
  },
  { path: '**', redirectTo: 'month' },
];

import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { LoginPageComponent } from './features/auth/login-page.component';
import { AccountsPageComponent } from './features/accounts/accounts-page.component';
import { CardsPageComponent } from './features/cards/cards-page.component';
import { CategoriesPageComponent } from './features/categories/categories-page.component';
import { PlaceholderPageComponent } from './features/placeholder/placeholder-page.component';
import { ShellLayoutComponent } from './layout/shell-layout.component';

export const routes: Routes = [
  { path: 'login', component: LoginPageComponent },
  {
    path: '',
    component: ShellLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'categories' },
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
        component: PlaceholderPageComponent,
        data: { title: 'Despesas' },
      },
    ],
  },
  { path: '**', redirectTo: 'categories' },
];

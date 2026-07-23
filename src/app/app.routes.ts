import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { LoginPageComponent } from './features/auth/login-page.component';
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
        component: PlaceholderPageComponent,
        data: { title: 'Categorias' },
      },
      {
        path: 'accounts',
        component: PlaceholderPageComponent,
        data: { title: 'Contas' },
      },
      {
        path: 'cards',
        component: PlaceholderPageComponent,
        data: { title: 'Cartões' },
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

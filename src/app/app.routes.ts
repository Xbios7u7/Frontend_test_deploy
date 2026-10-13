import { Routes } from '@angular/router';
import { authGuard, publicGuard, roleGuard } from './core/auth';
import { AuthLayoutComponent } from './layouts/auth-layout/auth-layout.component';
import { MainLayoutComponent } from './layouts/main-layout/main-layout.component';

export const routes: Routes = [
  /* ───────────────── Términos y Condiciones (Público y Autenticado) ───────────────── */
  {
    path: 'terms',
    title: 'Términos y Condiciones — SGAR',
    loadComponent: () => import('./features/terms/terms.component'),
  },

  /* ───────────────── Layout público (login) ───────────────── */
  {
    path: '',
    component: AuthLayoutComponent,
    canActivate: [publicGuard],
    children: [
      {
        path: 'login',
        loadComponent: () => import('./features/auth/login/login.component'),
      },
      { path: '', redirectTo: 'login', pathMatch: 'full' },
    ],
  },

  /* ───────────────── Layout principal (autenticado) ───────────────── */
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [

      /* Dashboard — accesible a cualquier rol autenticado */
      {
        path: 'dashboard',
        title: 'Dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component'),
      },

      /* ── SUPERADMINISTRADOR ── */

      // Usuarios
      {
        path: 'users',
        title: 'Usuarios',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/users/user-list/user-list.component'),
      },
      {
        path: 'users/new',
        title: 'Nuevo Usuario',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/users/user-form/user-form.component'),
      },
      {
        path: 'users/:id',
        title: 'Editar Usuario',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/users/user-form/user-form.component'),
      },

      // Áreas
      {
        path: 'areas',
        title: 'Áreas',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/areas/area-list/area-list.component'),
      },
      {
        path: 'areas/new',
        title: 'Nueva Área',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/areas/area-form/area-form.component'),
      },
      {
        path: 'areas/:id',
        title: 'Editar Área',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/areas/area-form/area-form.component'),
      },

      // Roles
      {
        path: 'roles',
        title: 'Roles',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/roles/role-list/role-list.component'),
      },
      {
        path: 'roles/new',
        title: 'Nuevo Rol',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/roles/role-form/role-form.component'),
      },
      {
        path: 'roles/:id',
        title: 'Editar Rol',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/roles/role-form/role-form.component'),
      },

      // Permisos
      {
        path: 'permissions',
        title: 'Permisos',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/permissions/permission-list/permission-list.component'),
      },
      {
        path: 'permissions/new',
        title: 'Nuevo Permiso',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/permissions/permission-form/permission-form.component'),
      },
      {
        path: 'permissions/:id',
        title: 'Editar Permiso',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/permissions/permission-form/permission-form.component'),
      },

      // Recursos (superadmin — todos)
      {
        path: 'resources',
        title: 'Recursos',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/resources/resource-list/resource-list.component'),
      },
      {
        path: 'resources/new',
        title: 'Nuevo Recurso',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/resources/resource-form/resource-form.component'),
      },
      {
        path: 'resources/:id/edit',
        title: 'Editar Recurso',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/resources/resource-form/resource-form.component'),
      },
      {
        path: 'resources/:id/upload',
        title: 'Subir Archivo',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador', 'administrador'] },
        loadComponent: () => import('./features/resources/resource-upload/resource-upload.component'),
      },

      // Auditoría (superadmin — global)
      {
        path: 'audit',
        title: 'Auditoría',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/audit/audit-list/audit-list.component'),
      },
      {
        path: 'audit/:id',
        title: 'Detalle de Auditoría',
        canActivate: [roleGuard],
        data: { roles: ['superadministrador'] },
        loadComponent: () => import('./features/audit/audit-detail/audit-detail.component'),
      },

      /* ── ADMINISTRADOR DE ÁREA ── */
      {
        path: 'mi-area/resources',
        title: 'Recursos de mi Área',
        canActivate: [roleGuard],
        data: { roles: ['administrador'], areaScoped: true },
        loadComponent: () => import('./features/resources/resource-list/resource-list.component'),
      },
      {
        path: 'mi-area/resources/new',
        title: 'Nuevo Recurso de mi Área',
        canActivate: [roleGuard],
        data: { roles: ['administrador'], areaScoped: true },
        loadComponent: () => import('./features/resources/resource-form/resource-form.component'),
      },
      {
        path: 'mi-area/resources/:id/edit',
        title: 'Editar Recurso del Área',
        canActivate: [roleGuard],
        data: { roles: ['administrador'], areaScoped: true },
        loadComponent: () => import('./features/resources/resource-form/resource-form.component'),
      },
      {
        path: 'mi-area/resources/:id/upload',
        title: 'Subir Archivo o Portada',
        canActivate: [roleGuard],
        data: { roles: ['administrador'], areaScoped: true },
        loadComponent: () => import('./features/resources/resource-upload/resource-upload.component'),
      },
      {
        path: 'mi-area/users',
        title: 'Usuarios de mi Área',
        canActivate: [roleGuard],
        data: { roles: ['administrador'], areaScoped: true },
        loadComponent: () => import('./features/users/user-list/user-list.component'),
      },
      {
        path: 'mi-area/users/new',
        title: 'Nuevo Usuario del Área',
        canActivate: [roleGuard],
        data: { roles: ['administrador'], areaScoped: true },
        loadComponent: () => import('./features/users/user-form/user-form.component'),
      },
      {
        path: 'mi-area/users/:id/edit',
        title: 'Editar Usuario del Área',
        canActivate: [roleGuard],
        data: { roles: ['administrador'], areaScoped: true },
        loadComponent: () => import('./features/users/user-form/user-form.component'),
      },
      {
        path: 'mi-area/audit',
        title: 'Auditoría de mi Área',
        canActivate: [roleGuard],
        data: { roles: ['administrador'], areaScoped: true },
        loadComponent: () => import('./features/audit/audit-list/audit-list.component'),
      },
      {
        path: 'mi-area/audit/:id',
        title: 'Detalle de Auditoría del Área',
        canActivate: [roleGuard],
        data: { roles: ['administrador'], areaScoped: true },
        loadComponent: () => import('./features/audit/audit-detail/audit-detail.component'),
      },

      /* ── USUARIO NORMAL / OPERADOR (AREA-USER.md) ── */
      {
        path: 'mis-recursos',
        title: 'Mis Recursos',
        canActivate: [roleGuard],
        data: { roles: ['usuario normal'], userScoped: true },
        loadComponent: () => import('./features/resources/resource-list/resource-list.component'),
      },
      {
        path: 'mis-recursos/new',
        title: 'Nuevo Recurso',
        canActivate: [roleGuard],
        data: { roles: ['usuario normal'], userScoped: true },
        loadComponent: () => import('./features/resources/resource-form/resource-form.component'),
      },
      {
        path: 'mis-recursos/:id/edit',
        title: 'Editar Recurso',
        canActivate: [roleGuard],
        data: { roles: ['usuario normal'], userScoped: true },
        loadComponent: () => import('./features/resources/resource-form/resource-form.component'),
      },
      {
        path: 'mis-recursos/:id/upload',
        title: 'Subir Archivo o Portada',
        canActivate: [roleGuard],
        data: { roles: ['usuario normal'], userScoped: true },
        loadComponent: () => import('./features/resources/resource-upload/resource-upload.component'),
      },

      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ],
  },

  /* ───────────────── Fallback ───────────────── */
  { path: '**', redirectTo: 'login' },
];

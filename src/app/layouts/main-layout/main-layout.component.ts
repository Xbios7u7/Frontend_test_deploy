import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { AuthService } from '../../core/auth';
import { UsersService } from '../../features/users/services/users.service';

interface NavSection {
  title: string;
  items: NavItem[];
}

interface NavItem {
  icon: string;
  label: string;
  route: string;
  permission?: string;
  roles?: string[];
}

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    MatMenuModule,
    MatDividerModule,
  ],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.css',
})
export class MainLayoutComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);
  readonly collapsed = signal(false);

  /* ─── Modal de Avatar ─── */
  readonly isAvatarModalOpen = signal(false);
  readonly isUploadingAvatar = signal(false);
  readonly avatarPreview = signal<string | null>(null);
  selectedFile: File | null = null;
  avatarModalError: string | null = null;

  private get noAvatarCacheKey(): string {
    const uid = this.authService.profile()?.id || this.authService.user()?.email || 'current';
    return `sgar_no_avatar_${uid}`;
  }

  ngOnInit(): void {
    // Si el usuario está autenticado, cargar su avatar firmado desde S3 solo si no sabemos que carece de él
    if (this.authService.isAuthenticated()) {
      const skipFetch = typeof localStorage !== 'undefined' && localStorage.getItem(this.noAvatarCacheKey) === '1';
      if (skipFetch) return;

      this.usersService.getMyAvatar().subscribe({
        next: (res) => {
          if (res?.url) {
            if (typeof localStorage !== 'undefined') {
              localStorage.removeItem(this.noAvatarCacheKey);
            }
            this.authService.updateAvatarUrl(res.url);
          }
        },
        error: (err) => {
          if (err?.status === 404 && typeof localStorage !== 'undefined') {
            localStorage.setItem(this.noAvatarCacheKey, '1');
          }
        },
      });
    }
  }

  /** Sections de navegación agrupadas por contexto */
  private readonly navSections: NavSection[] = [
    {
      title: 'General',
      items: [
        { icon: 'dashboard', label: 'Dashboard', route: '/dashboard' },
      ],
    },
    {
      title: 'Administración Global',
      items: [
        { icon: 'people', label: 'Usuarios', route: '/users', roles: ['superadministrador'] },
        { icon: 'business', label: 'Áreas', route: '/areas', roles: ['superadministrador'] },
        { icon: 'admin_panel_settings', label: 'Roles', route: '/roles', roles: ['superadministrador'] },
        { icon: 'lock', label: 'Permisos', route: '/permissions', roles: ['superadministrador'] },
        { icon: 'inventory_2', label: 'Recursos', route: '/resources', roles: ['superadministrador'] },
        { icon: 'history', label: 'Auditoría', route: '/audit', roles: ['superadministrador'] },
      ],
    },
    {
      title: 'Mi Área',
      items: [
        { icon: 'people', label: 'Usuarios del Área', route: '/mi-area/users', roles: ['administrador'] },
        { icon: 'inventory_2', label: 'Recursos del Área', route: '/mi-area/resources', roles: ['administrador'] },
        { icon: 'history', label: 'Auditoría del Área', route: '/mi-area/audit', roles: ['administrador'] },
      ],
    },
    {
      title: 'Mi Espacio',
      items: [
        { icon: 'inventory_2', label: 'Mis Recursos', route: '/mis-recursos', roles: ['usuario normal'] },
      ],
    },
  ];

  /** Secciones filtradas según el rol del usuario autenticado */
  readonly filteredSections = computed(() => {
    return this.navSections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => {
          if (item.roles && !this.authService.hasAnyRole(item.roles)) {
            return false;
          }
          if (item.permission && !this.authService.hasPermission(item.permission)) {
            return false;
          }
          return true;
        }),
      }))
      .filter((section) => section.items.length > 0);
  });

  /** Role badge computed para mostrar en sidebar */
  readonly roleBadge = computed(() => {
    if (this.authService.isSuperAdmin()) {
      return { label: 'Super Admin', class: 'role-tag--superadmin' };
    }
    if (this.authService.isAreaAdmin()) {
      return { label: 'Admin de Área', class: 'role-tag--areaadmin' };
    }
    if (this.authService.isAreaUser()) {
      return { label: 'Operador', class: 'role-tag--operator' };
    }
    const role = this.authService.userRole();
    return { label: role ?? 'Usuario', class: 'role-tag--default' };
  });

  /** Nombre del área para el topbar (solo para usuarios desde area_admin hacia abajo) */
  readonly areaDisplayName = computed(() => {
    if (this.authService.isSuperAdmin()) return null;
    return this.authService.userAreaName() ?? null;
  });

  toggleSidebar(): void {
    this.collapsed.update((v) => !v);
  }

  /* ─── Acciones de Avatar ─── */
  openAvatarModal(): void {
    this.avatarModalError = null;
    this.selectedFile = null;
    this.avatarPreview.set(this.authService.user()?.avatarUrl ?? null);
    this.isAvatarModalOpen.set(true);
  }

  closeAvatarModal(): void {
    this.isAvatarModalOpen.set(false);
    this.selectedFile = null;
    this.avatarModalError = null;
  }

  onAvatarSelected(event: Event): void {
    this.avatarModalError = null;
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      this.avatarModalError = 'Formato no admitido. Selecciona una imagen JPEG, PNG o WebP.';
      input.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.avatarModalError = 'La imagen no debe superar los 5 MiB.';
      input.value = '';
      return;
    }

    this.selectedFile = file;
    this.avatarPreview.set(URL.createObjectURL(file));
  }

  saveAvatar(): void {
    if (!this.selectedFile) return;
    this.isUploadingAvatar.set(true);
    this.avatarModalError = null;

    this.usersService.uploadMyAvatar(this.selectedFile).subscribe({
      next: () => {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(this.noAvatarCacheKey);
        }
        this.usersService.getMyAvatar().subscribe({
          next: (res) => {
            this.authService.updateAvatarUrl(res.url);
            this.isUploadingAvatar.set(false);
            this.closeAvatarModal();
          },
          error: () => {
            this.isUploadingAvatar.set(false);
            this.closeAvatarModal();
          },
        });
      },
      error: (err) => {
        this.isUploadingAvatar.set(false);
        this.avatarModalError = err?.error?.message || 'Error al subir el avatar.';
      },
    });
  }

  deleteAvatar(): void {
    this.isUploadingAvatar.set(true);
    this.avatarModalError = null;

    this.usersService.deleteMyAvatar().subscribe({
      next: () => {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(this.noAvatarCacheKey, '1');
        }
        this.authService.updateAvatarUrl(null);
        this.avatarPreview.set(null);
        this.selectedFile = null;
        this.isUploadingAvatar.set(false);
        this.closeAvatarModal();
      },
      error: (err) => {
        this.isUploadingAvatar.set(false);
        this.avatarModalError = err?.error?.message || 'Error al eliminar el avatar.';
      },
    });
  }
}

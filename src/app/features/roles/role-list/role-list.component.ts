import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';

import { RolesService, Role, CreateRoleDto, UpdateRoleDto } from '../services/roles.service';
import { PermissionsService, Permission } from '../../permissions/services/permissions.service';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-role-list',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, StatusBadgeComponent, PageHeaderComponent],
  templateUrl: './role-list.component.html',
  styleUrl: './role-list.component.css',
})
export default class RoleListComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly permissionsService = inject(PermissionsService);

  roles: Role[] = [];
  isLoading = false;
  isToggling: Record<number, boolean> = {};
  isDeleting: Record<number, boolean> = {};
  alert: { type: 'success' | 'error'; message: string } | null = null;

  /* ─── modal estado ─── */
  isModalOpen = false;
  modalMode: 'create' | 'edit' | 'view' = 'create';
  selectedRole: Role | null = null;
  roleForm!: FormGroup;
  isSaving = false;

  /* ─── gestión de permisos del rol ─── */
  allPermissions: Permission[] = [];
  permissionsByRole: Record<number, Permission[]> = {};
  isPermissionsModalOpen = false;
  roleForPermissions: Role | null = null;
  selectedPermissionIds = new Set<number>();
  private initialPermissionIds = new Set<number>();
  isSavingPermissions = false;
  isLoadingPermissions = false;
  permSearch = '';
  permModuleFilter = '';
  permCategoryFilter: 'all' | 'system' | 'area' | 'assigned' = 'all';

  private readonly systemModules = new Set([
    'users',
    'roles',
    'permissions',
    'areas',
    'resources',
    'audit',
    'auth',
    'system',
    'dashboard',
  ]);

  private readonly moduleLabels: Record<string, string> = {
    users: 'Usuarios',
    roles: 'Roles',
    permissions: 'Permisos',
    areas: 'Áreas',
    resources: 'Recursos',
    audit: 'Auditoría',
    auth: 'Autenticación',
    system: 'Sistema',
    dashboard: 'Panel principal',
  };

  page = 1;
  limit = 20;
  total = 0;
  totalPages = 0;

  searchTerm = '';
  filterActive: boolean | undefined = undefined;
  private searchInput$ = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(private rolesService: RolesService, private router: Router) {}

  ngOnInit(): void {
    this.buildForm();
    this.loadAllPermissions();
    this.loadData();
    this.searchInput$
      .pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe((q) => { this.searchTerm = q; this.page = 1; this.loadData(); });
  }

  private loadAllPermissions(): void {
    this.permissionsService.findAll({ limit: 100 }).subscribe({
      next: (res) => {
        this.allPermissions = res.data.filter((p) => p.isActive);
      },
      error: () => {},
    });
  }

  private buildForm(): void {
    this.roleForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      description: [''],
    });
  }

  openCreateModal(): void {
    this.modalMode = 'create';
    this.selectedRole = null;
    this.roleForm.reset({ name: '', description: '' });
    this.isModalOpen = true;
  }

  openEditModal(role: Role): void {
    this.modalMode = 'edit';
    this.selectedRole = role;
    this.roleForm.patchValue({
      name: role.name,
      description: role.description ?? '',
    });
    this.isModalOpen = true;
  }

  openViewModal(role: Role): void {
    this.modalMode = 'view';
    this.selectedRole = role;
    this.isModalOpen = true;
  }

  closeModal(): void {
    this.isModalOpen = false;
    this.selectedRole = null;
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('app-modal-overlay')) {
      this.closeModal();
    }
  }

  saveRoleModal(): void {
    if (this.roleForm.invalid) {
      this.roleForm.markAllAsTouched();
      return;
    }
    this.isSaving = true;
    const { name, description } = this.roleForm.getRawValue();

    const request$ = this.modalMode === 'edit' && this.selectedRole
      ? this.rolesService.update(this.selectedRole.id, { name, description: description || null } as UpdateRoleDto)
      : this.rolesService.create({ name, description: description || null } as CreateRoleDto);

    request$.subscribe({
      next: () => {
        this.isSaving = false;
        this.closeModal();
        this.showAlert('success', `Rol ${this.modalMode === 'edit' ? 'actualizado' : 'creado'} correctamente.`);
        this.loadData();
      },
      error: (err) => {
        this.isSaving = false;
        this.showAlert('error', err.error?.message || 'Error al guardar el rol.');
      },
    });
  }

  isInvalid(field: string): boolean {
    const c = this.roleForm.get(field);
    return !!(c && c.invalid && c.touched);
  }

  getError(field: string): string {
    const c = this.roleForm.get(field);
    if (!c?.errors) return '';
    if (c.errors['required']) return 'Campo requerido.';
    if (c.errors['minlength']) return `Mínimo ${c.errors['minlength'].requiredLength} caracteres.`;
    return 'Campo inválido.';
  }

  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }

  loadData(): void {
    this.isLoading = true;
    this.rolesService.findAll({
      page: this.page,
      limit: this.limit,
      q: this.searchTerm || undefined,
      isActive: this.filterActive,
    }).subscribe({
      next: (res) => {
        this.roles = res.data;
        this.total = res.total;
        this.totalPages = res.totalPages;
        this.isLoading = false;
        // Cargar permisos asociados a cada rol para mostrar badges y conteos
        this.roles.forEach((r) => this.fetchRolePermissions(r.id));
      },
      error: () => { this.showAlert('error', 'Error al cargar roles.'); this.isLoading = false; },
    });
  }

  fetchRolePermissions(roleId: number): void {
    this.rolesService.getPermissions(roleId).subscribe({
      next: (perms: any) => {
        this.permissionsByRole[roleId] = Array.isArray(perms) ? perms : (perms?.permissions || []);
      },
      error: () => {
        this.permissionsByRole[roleId] = [];
      },
    });
  }

  getRolePermsCount(roleId: number): number {
    return this.permissionsByRole[roleId] ? this.permissionsByRole[roleId].length : 0;
  }

  getRolePerms(roleId: number): Permission[] {
    return this.permissionsByRole[roleId] || [];
  }

  openPermissionsFromDetail(): void {
    const role = this.selectedRole;
    this.closeModal();
    if (role) {
      this.openPermissionsModal(role);
    }
  }

  /* ─── modal de gestión de permisos del rol ─── */

  openPermissionsModal(role: Role | null | undefined): void {
    if (!role) return;
    this.roleForPermissions = role;
    this.selectedPermissionIds.clear();
    this.initialPermissionIds.clear();
    this.isLoadingPermissions = true;
    this.isPermissionsModalOpen = true;
    this.permSearch = '';
    this.permModuleFilter = '';
    this.permCategoryFilter = 'all';

    this.rolesService.getPermissions(role.id).subscribe({
      next: (perms: any) => {
        const list: Permission[] = Array.isArray(perms) ? perms : (perms?.permissions || []);
        this.permissionsByRole[role.id] = list;
        list.forEach((p) => {
          this.selectedPermissionIds.add(p.id);
          this.initialPermissionIds.add(p.id);
        });
        this.isLoadingPermissions = false;
      },
      error: () => {
        this.isLoadingPermissions = false;
        this.showAlert('error', 'No se pudieron cargar los permisos del rol.');
      },
    });
  }

  closePermissionsModal(): void {
    this.isPermissionsModalOpen = false;
    this.roleForPermissions = null;
    this.selectedPermissionIds.clear();
    this.initialPermissionIds.clear();
  }

  onPermissionsBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('app-modal-overlay')) {
      this.closePermissionsModal();
    }
  }

  togglePermission(id: number): void {
    if (this.selectedPermissionIds.has(id)) {
      this.selectedPermissionIds.delete(id);
    } else {
      this.selectedPermissionIds.add(id);
    }
  }

  isPermissionSelected(id: number): boolean {
    return this.selectedPermissionIds.has(id);
  }

  selectAllFiltered(): void {
    this.filteredPermissions.forEach((p) => this.selectedPermissionIds.add(p.id));
  }

  deselectAllFiltered(): void {
    this.filteredPermissions.forEach((p) => this.selectedPermissionIds.delete(p.id));
  }

  saveRolePermissions(): void {
    if (!this.roleForPermissions) return;
    this.isSavingPermissions = true;
    const ids = Array.from(this.selectedPermissionIds);
    this.rolesService.setPermissions(this.roleForPermissions.id, ids).subscribe({
      next: (updatedPerms: any) => {
        const list = Array.isArray(updatedPerms) ? updatedPerms : (updatedPerms?.permissions || []);
        this.permissionsByRole[this.roleForPermissions!.id] = list;
        this.isSavingPermissions = false;
        const count = ids.length;
        const roleName = this.roleForPermissions?.name;
        this.closePermissionsModal();
        this.showAlert('success', `Permisos de "${roleName}" guardados correctamente (${count} permisos activos).`);
      },
      error: (err) => {
        this.isSavingPermissions = false;
        this.showAlert('error', err.error?.message || 'Error al guardar permisos del rol.');
      },
    });
  }

  isSystemPermission(p: Permission): boolean {
    return this.systemModules.has((p.module || '').trim().toLowerCase());
  }

  getPermissionFriendlyModule(module: string): string {
    const key = (module || '').trim().toLowerCase();
    return this.moduleLabels[key] || module;
  }

  get hasPermissionChanges(): boolean {
    if (this.selectedPermissionIds.size !== this.initialPermissionIds.size) return true;
    for (const id of this.selectedPermissionIds) {
      if (!this.initialPermissionIds.has(id)) return true;
    }
    return false;
  }

  get availableModules(): string[] {
    const mods = new Set(this.allPermissions.map((p) => p.module));
    return Array.from(mods).sort();
  }

  get filteredPermissions(): Permission[] {
    return this.allPermissions.filter((p) => {
      const term = this.permSearch.toLowerCase().trim();
      const friendlyModule = this.getPermissionFriendlyModule(p.module).toLowerCase();
      const matchesSearch = !term ||
        p.name.toLowerCase().includes(term) ||
        (p.description || '').toLowerCase().includes(term) ||
        p.key.toLowerCase().includes(term) ||
        p.module.toLowerCase().includes(term) ||
        friendlyModule.includes(term);
      const matchesModule = !this.permModuleFilter || p.module === this.permModuleFilter;
      const matchesCategory =
        this.permCategoryFilter === 'all' ||
        (this.permCategoryFilter === 'system' && this.isSystemPermission(p)) ||
        (this.permCategoryFilter === 'area' && !this.isSystemPermission(p)) ||
        (this.permCategoryFilter === 'assigned' && this.selectedPermissionIds.has(p.id));
      return matchesSearch && matchesModule && matchesCategory;
    });
  }

  get filteredSystemPermissions(): Permission[] {
    return this.filteredPermissions.filter((p) => this.isSystemPermission(p));
  }

  get filteredAreaPermissions(): Permission[] {
    return this.filteredPermissions.filter((p) => !this.isSystemPermission(p));
  }

  getSelectedCountIn(list: Permission[]): number {
    return list.filter((p) => this.selectedPermissionIds.has(p.id)).length;
  }

  onSearch(term: string): void { this.searchInput$.next(term); }

  onFilterChange(value: string): void {
    this.filterActive = value === '' ? undefined : value === 'true';
    this.page = 1;
    this.loadData();
  }

  navigateToNew(): void { this.openCreateModal(); }
  navigateToEdit(id: number): void {
    const r = this.roles.find((item) => item.id === id);
    if (r) {
      this.openEditModal(r);
    } else {
      this.rolesService.findById(id).subscribe({
        next: (role) => this.openEditModal(role),
        error: () => this.showAlert('error', 'No se pudo cargar el rol.'),
      });
    }
  }

  toggleRole(role: Role): void {
    this.isToggling[role.id] = true;
    this.rolesService.toggle(role.id, role.isActive).subscribe({
      next: (updated) => {
        const idx = this.roles.findIndex((r) => r.id === updated.id);
        if (idx !== -1) this.roles[idx] = updated;
        this.isToggling[role.id] = false;
        this.showAlert('success', `Rol ${updated.isActive ? 'activado' : 'desactivado'}.`);
      },
      error: () => { this.isToggling[role.id] = false; this.showAlert('error', 'No se pudo cambiar el estado.'); },
    });
  }

  deleteRole(role: Role): void {
    const confirmMsg = `¿Estás seguro de que deseas eliminar el rol "${role.name}"?`;
    if (!confirm(confirmMsg)) return;

    this.isDeleting[role.id] = true;
    this.rolesService.remove(role.id).subscribe({
      next: () => {
        this.roles = this.roles.filter((r) => r.id !== role.id);
        this.total = Math.max(0, this.total - 1);
        delete this.isDeleting[role.id];
        this.showAlert('success', 'Rol eliminado correctamente.');
      },
      error: (err) => {
        delete this.isDeleting[role.id];
        if (err?.status === 409) {
          this.showAlert(
            'error',
            `No se puede eliminar el rol "${role.name}" porque tiene usuarios asignados. Cambia el rol de esos usuarios primero.`
          );
        } else {
          this.showAlert('error', err?.error?.message || 'No se pudo eliminar el rol.');
        }
      },
    });
  }

  goToPage(p: number): void { if (p < 1 || p > this.totalPages) return; this.page = p; this.loadData(); }
  get pages(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }

  showAlert(type: 'success' | 'error', message: string): void {
    this.alert = { type, message };
    setTimeout(() => (this.alert = null), type === 'error' ? 6000 : 3500);
  }

  trackById(_: number, role: Role): number { return role.id; }
}

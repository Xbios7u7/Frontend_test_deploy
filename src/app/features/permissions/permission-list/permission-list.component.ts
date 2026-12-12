import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';

import { PermissionsService, Permission, CreatePermissionDto, UpdatePermissionDto } from '../services/permissions.service';
import { AreasService, Area } from '../../areas/services/areas.service';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

export type PermissionAccessKind = 'area_admin' | 'area_operator' | 'viewer' | 'system_admin';

export interface PermissionKindMeta {
  kind: PermissionAccessKind;
  label: string;
  shortDesc: string;
  icon: string;
  badgeClass: string;
}

@Component({
  selector: 'app-permission-list',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, StatusBadgeComponent, PageHeaderComponent],
  templateUrl: './permission-list.component.html',
  styleUrl: './permission-list.component.css',
})
export default class PermissionListComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly areasService = inject(AreasService);

  permissions: Permission[] = [];
  areas: Area[] = [];
  isLoading = false;
  isToggling: Record<number, boolean> = {};
  isDeleting: Record<number, boolean> = {};
  alert: { type: 'success' | 'error'; message: string } | null = null;

  /* ─── modal estado ─── */
  isModalOpen = false;
  modalMode: 'create' | 'edit' | 'view' = 'create';
  selectedPermission: Permission | null = null;
  permissionForm!: FormGroup;
  isSaving = false;
  selectedPreset: PermissionAccessKind = 'area_admin';
  selectedTarget = '';

  page = 1;
  limit = 20;
  total = 0;
  totalPages = 0;

  searchTerm = '';
  filterModule = '';
  filterActive: boolean | undefined = undefined;
  filterKind: '' | PermissionAccessKind = '';
  private searchInput$ = new Subject<string>();
  private destroy$ = new Subject<void>();

  readonly systemModulesList = [
    { value: 'users', label: 'Usuarios (users)' },
    { value: 'roles', label: 'Roles (roles)' },
    { value: 'permissions', label: 'Permisos (permissions)' },
    { value: 'areas', label: 'Áreas (areas)' },
    { value: 'resources', label: 'Recursos (resources)' },
    { value: 'audit', label: 'Auditoría (audit)' },
  ];

  private readonly systemModuleKeys = new Set([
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

  readonly permissionPresets: { kind: PermissionAccessKind; label: string; desc: string; icon: string; example: string }[] = [
    {
      kind: 'area_admin',
      label: 'Admin de Área',
      desc: 'Gestiona usuarios, recursos y auditoría de un área',
      icon: 'admin_panel_settings',
      example: 'ej: finanzas.manage',
    },
    {
      kind: 'area_operator',
      label: 'Operador / Usuario de Área',
      desc: 'Sube y administra recursos diarios de su área',
      icon: 'person',
      example: 'ej: finanzas.user_area',
    },
    {
      kind: 'viewer',
      label: 'Solo Lectura / Consulta',
      desc: 'Solo puede ver y descargar documentos o recursos',
      icon: 'visibility',
      example: 'ej: resources.user_view',
    },
    {
      kind: 'system_admin',
      label: 'Admin Global / Sistema',
      desc: 'Control general de usuarios, roles, áreas o auditoría',
      icon: 'shield',
      example: 'ej: users.manage',
    },
  ];

  constructor(private permissionsService: PermissionsService, private router: Router) {}

  ngOnInit(): void {
    this.buildForm();
    this.loadData();
    this.loadAreas();
    this.searchInput$
      .pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe((q) => { this.searchTerm = q; this.page = 1; this.loadData(); });
  }

  private loadAreas(): void {
    this.areasService.findAll({ limit: 100 }).subscribe({
      next: (res) => {
        this.areas = res.data.filter((a) => a.isActive);
      },
      error: () => {},
    });
  }

  private buildForm(): void {
    this.permissionForm = this.fb.group({
      key:         ['', [Validators.required, Validators.pattern(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/)]],
      name:        ['', [Validators.required, Validators.minLength(3)]],
      module:      ['', Validators.required],
      description: [''],
    });
  }

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  getPermissionKind(perm: Permission): PermissionKindMeta {
    const key = (perm.key || '').toLowerCase();
    const mod = (perm.module || '').trim().toLowerCase();
    const isSystemMod = this.systemModuleKeys.has(mod);

    if (
      key.includes('.read') ||
      key.includes('.view') ||
      key.includes('user_view') ||
      key.includes('.list') ||
      key.includes('.consult')
    ) {
      return {
        kind: 'viewer',
        label: 'Solo Lectura',
        shortDesc: 'Permite únicamente ver y consultar información sin modificar.',
        icon: 'visibility',
        badgeClass: 'kind-badge--viewer',
      };
    }

    if (
      key.includes('user_area') ||
      key.includes('.operate') ||
      key.includes('.operator') ||
      key.includes('.upload') ||
      key.includes('.write') ||
      key.includes('.create')
    ) {
      return {
        kind: 'area_operator',
        label: 'Operador / Área',
        shortDesc: 'Permite operar y cargar recursos dentro del área asignada.',
        icon: 'person',
        badgeClass: 'kind-badge--operator',
      };
    }

    if (!isSystemMod) {
      return {
        kind: 'area_admin',
        label: 'Admin de Área',
        shortDesc: 'Habilita la administración completa del departamento o área.',
        icon: 'admin_panel_settings',
        badgeClass: 'kind-badge--area-admin',
      };
    }

    return {
      kind: 'system_admin',
      label: 'Sistema Global',
      shortDesc: 'Otorga control administrativo sobre un módulo global de SGAR.',
      icon: 'shield',
      badgeClass: 'kind-badge--system',
    };
  }

  get displayedPermissions(): Permission[] {
    if (!this.filterKind) return this.permissions;
    return this.permissions.filter((p) => this.getPermissionKind(p).kind === this.filterKind);
  }

  countByKind(kind: PermissionAccessKind): number {
    return this.permissions.filter((p) => this.getPermissionKind(p).kind === kind).length;
  }

  selectPreset(kind: PermissionAccessKind): void {
    this.selectedPreset = kind;
    if (this.selectedTarget) {
      this.applyTemplateFromTarget(this.selectedTarget);
    }
  }

  onTargetSelected(target: string): void {
    this.selectedTarget = target;
    if (target) {
      this.applyTemplateFromTarget(target);
    }
  }

  private applyTemplateFromTarget(target: string): void {
    const slug = this.slugify(target);
    const sysMod = this.systemModulesList.find((m) => m.value === target);
    const friendlyTarget = sysMod ? sysMod.label.split(' (')[0] : target;

    if (this.selectedPreset === 'area_admin') {
      this.permissionForm.patchValue({
        key: `${slug}.manage`,
        name: `Administración ${friendlyTarget}`,
        module: target,
        description: `Permiso de Administrador de Área para gestionar usuarios, recursos y auditoría de ${friendlyTarget}.`,
      });
    } else if (this.selectedPreset === 'area_operator') {
      this.permissionForm.patchValue({
        key: `${slug}.user_area`,
        name: `Operador de ${friendlyTarget}`,
        module: target,
        description: `Permiso de Usuario / Operador para crear, subir y gestionar recursos en ${friendlyTarget}.`,
      });
    } else if (this.selectedPreset === 'viewer') {
      this.permissionForm.patchValue({
        key: `${slug}.user_view`,
        name: `Solo Lectura en ${friendlyTarget}`,
        module: target,
        description: `Permiso de solo consulta para ver y descargar documentos o recursos de ${friendlyTarget} sin editar.`,
      });
    } else {
      this.permissionForm.patchValue({
        key: `${slug}.manage`,
        name: `Gestión de ${friendlyTarget}`,
        module: target,
        description: `Control administrativo global sobre el módulo ${friendlyTarget}.`,
      });
    }
  }

  openCreateModal(): void {
    this.modalMode = 'create';
    this.selectedPermission = null;
    this.selectedPreset = 'area_admin';
    this.selectedTarget = '';
    this.permissionForm.reset({ key: '', name: '', module: '', description: '' });
    this.isModalOpen = true;
  }

  openEditModal(perm: Permission): void {
    this.modalMode = 'edit';
    this.selectedPermission = perm;
    this.selectedPreset = this.getPermissionKind(perm).kind;
    this.selectedTarget = perm.module;
    this.permissionForm.patchValue({
      key: perm.key,
      name: perm.name,
      module: perm.module,
      description: perm.description ?? '',
    });
    this.isModalOpen = true;
  }

  openViewModal(perm: Permission): void {
    this.modalMode = 'view';
    this.selectedPermission = perm;
    this.isModalOpen = true;
  }

  closeModal(): void {
    this.isModalOpen = false;
    this.selectedPermission = null;
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('app-modal-overlay')) {
      this.closeModal();
    }
  }

  savePermissionModal(): void {
    if (this.permissionForm.invalid) {
      this.permissionForm.markAllAsTouched();
      return;
    }
    this.isSaving = true;
    const { key, name, module, description } = this.permissionForm.getRawValue();
    const payload = { key, name, module, description: description?.trim() || null };

    const request$ = this.modalMode === 'edit' && this.selectedPermission
      ? this.permissionsService.update(this.selectedPermission.id, payload as UpdatePermissionDto)
      : this.permissionsService.create(payload as CreatePermissionDto);

    request$.subscribe({
      next: () => {
        this.isSaving = false;
        this.closeModal();
        this.showAlert('success', `Permiso ${this.modalMode === 'edit' ? 'actualizado' : 'creado'} correctamente.`);
        this.loadData();
      },
      error: (err) => {
        this.isSaving = false;
        this.showAlert('error', err.error?.message || 'Error al guardar el permiso.');
      },
    });
  }

  isInvalid(field: string): boolean {
    const c = this.permissionForm.get(field);
    return !!(c && c.invalid && c.touched);
  }

  getError(field: string): string {
    const c = this.permissionForm.get(field);
    if (!c?.errors) return '';
    if (c.errors['required']) return 'Campo requerido.';
    if (c.errors['minlength']) return `Mínimo ${c.errors['minlength'].requiredLength} caracteres.`;
    if (c.errors['pattern']) return 'Formato: modulo.accion usando minúsculas, números o _ (ej: finanzas.user_area)';
    return 'Campo inválido.';
  }

  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }

  loadData(): void {
    this.isLoading = true;
    this.permissionsService.findAll({
      page: this.page,
      limit: this.limit,
      q: this.searchTerm || undefined,
      module: this.filterModule || undefined,
      isActive: this.filterActive,
    }).subscribe({
      next: (res) => { this.permissions = res.data; this.total = res.total; this.totalPages = res.totalPages; this.isLoading = false; },
      error: () => { this.showAlert('error', 'Error al cargar permisos.'); this.isLoading = false; },
    });
  }

  onSearch(term: string): void { this.searchInput$.next(term); }

  onModuleChange(value: string): void { this.filterModule = value; this.page = 1; this.loadData(); }
  onFilterChange(value: string): void { this.filterActive = value === '' ? undefined : value === 'true'; this.page = 1; this.loadData(); }

  navigateToNew(): void { this.openCreateModal(); }
  navigateToEdit(id: number): void {
    const p = this.permissions.find((item) => item.id === id);
    if (p) {
      this.openEditModal(p);
    } else {
      this.permissionsService.findById(id).subscribe({
        next: (perm) => this.openEditModal(perm),
        error: () => this.showAlert('error', 'No se pudo cargar el permiso.'),
      });
    }
  }

  togglePermission(perm: Permission): void {
    this.isToggling[perm.id] = true;
    this.permissionsService.toggle(perm.id, perm.isActive).subscribe({
      next: (updated) => {
        const idx = this.permissions.findIndex((p) => p.id === updated.id);
        if (idx !== -1) this.permissions[idx] = updated;
        this.isToggling[perm.id] = false;
        this.showAlert('success', `Permiso ${updated.isActive ? 'activado' : 'desactivado'}.`);
      },
      error: () => { this.isToggling[perm.id] = false; this.showAlert('error', 'No se pudo cambiar el estado.'); },
    });
  }

  deletePermission(perm: Permission): void {
    const confirmMsg = `¿Estás seguro de que deseas eliminar el permiso "${perm.name}"?`;
    if (!confirm(confirmMsg)) return;

    this.isDeleting[perm.id] = true;
    this.permissionsService.remove(perm.id).subscribe({
      next: () => {
        this.permissions = this.permissions.filter((p) => p.id !== perm.id);
        this.total = Math.max(0, this.total - 1);
        delete this.isDeleting[perm.id];
        this.showAlert('success', 'Permiso eliminado correctamente.');
      },
      error: () => {
        delete this.isDeleting[perm.id];
        this.showAlert('error', 'No se pudo eliminar el permiso.');
      },
    });
  }

  goToPage(p: number): void { if (p < 1 || p > this.totalPages) return; this.page = p; this.loadData(); }
  get pages(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  showAlert(type: 'success' | 'error', message: string): void { this.alert = { type, message }; setTimeout(() => (this.alert = null), 3500); }
  trackById(_: number, perm: Permission): number { return perm.id; }
}

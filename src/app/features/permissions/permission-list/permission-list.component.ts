import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';

import { PermissionsService, Permission, CreatePermissionDto, UpdatePermissionDto } from '../services/permissions.service';
import { AreasService, Area } from '../../areas/services/areas.service';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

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

  page = 1;
  limit = 20;
  total = 0;
  totalPages = 0;

  searchTerm = '';
  filterModule = '';
  filterActive: boolean | undefined = undefined;
  private searchInput$ = new Subject<string>();
  private destroy$ = new Subject<void>();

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
      key:    ['', [Validators.required, Validators.pattern(/^[a-z]+(\.[a-z]+)+$/)]],
      name:   ['', [Validators.required, Validators.minLength(3)]],
      module: ['', Validators.required],
    });
  }

  openCreateModal(): void {
    this.modalMode = 'create';
    this.selectedPermission = null;
    this.permissionForm.reset({ key: '', name: '', module: '' });
    this.isModalOpen = true;
  }

  openEditModal(perm: Permission): void {
    this.modalMode = 'edit';
    this.selectedPermission = perm;
    this.permissionForm.patchValue({
      key: perm.key,
      name: perm.name,
      module: perm.module,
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
    const { key, name, module } = this.permissionForm.getRawValue();

    const request$ = this.modalMode === 'edit' && this.selectedPermission
      ? this.permissionsService.update(this.selectedPermission.id, { key, name, module } as UpdatePermissionDto)
      : this.permissionsService.create({ key, name, module } as CreatePermissionDto);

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
    if (c.errors['pattern']) return 'Formato: modulo.accion (ej: users.read)';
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

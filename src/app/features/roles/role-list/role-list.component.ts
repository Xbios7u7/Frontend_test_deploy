import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';

import { RolesService, Role, CreateRoleDto, UpdateRoleDto } from '../services/roles.service';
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
    this.loadData();
    this.searchInput$
      .pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe((q) => { this.searchTerm = q; this.page = 1; this.loadData(); });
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
      },
      error: () => { this.showAlert('error', 'Error al cargar roles.'); this.isLoading = false; },
    });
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
      error: () => {
        delete this.isDeleting[role.id];
        this.showAlert('error', 'No se pudo eliminar el rol.');
      },
    });
  }

  goToPage(p: number): void { if (p < 1 || p > this.totalPages) return; this.page = p; this.loadData(); }
  get pages(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }

  showAlert(type: 'success' | 'error', message: string): void {
    this.alert = { type, message };
    setTimeout(() => (this.alert = null), 3500);
  }

  trackById(_: number, role: Role): number { return role.id; }
}

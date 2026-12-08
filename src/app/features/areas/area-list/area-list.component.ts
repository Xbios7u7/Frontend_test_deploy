import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';

import { AreasService, Area, CreateAreaDto, UpdateAreaDto } from '../services/areas.service';
import { PermissionsService } from '../../permissions/services/permissions.service';
import { RolesService } from '../../roles/services/roles.service';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-area-list',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, StatusBadgeComponent, PageHeaderComponent],
  templateUrl: './area-list.component.html',
  styleUrl: './area-list.component.css',
})
export default class AreaListComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly permissionsService = inject(PermissionsService);
  private readonly rolesService = inject(RolesService);

  areas: Area[] = [];
  isLoading = false;
  isToggling: Record<string, boolean> = {};
  isDeleting: Record<string, boolean> = {};
  alert: { type: 'success' | 'error'; message: string } | null = null;

  /* ─── modal estado ─── */
  isModalOpen = false;
  modalMode: 'create' | 'edit' | 'view' = 'create';
  selectedArea: Area | null = null;
  areaForm!: FormGroup;
  isSaving = false;

  page = 1;
  limit = 20;
  total = 0;
  totalPages = 0;

  searchTerm = '';
  filterActive: boolean | undefined = undefined;
  private searchInput$ = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(private areasService: AreasService, private router: Router) {}

  ngOnInit(): void {
    this.buildForm();
    this.loadData();
    this.searchInput$
      .pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe((q) => { this.searchTerm = q; this.page = 1; this.loadData(); });
  }

  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }

  private buildForm(): void {
    this.areaForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      description: [''],
    });
  }

  openCreateModal(): void {
    this.modalMode = 'create';
    this.selectedArea = null;
    this.areaForm.reset({ name: '', description: '' });
    this.isModalOpen = true;
  }

  openEditModal(area: Area): void {
    this.modalMode = 'edit';
    this.selectedArea = area;
    this.areaForm.patchValue({
      name: area.name,
      description: area.description ?? '',
    });
    this.isModalOpen = true;
  }

  openViewModal(area: Area): void {
    this.modalMode = 'view';
    this.selectedArea = area;
    this.isModalOpen = true;
  }

  closeModal(): void {
    this.isModalOpen = false;
    this.selectedArea = null;
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('app-modal-overlay')) {
      this.closeModal();
    }
  }

  saveAreaModal(): void {
    if (this.areaForm.invalid) {
      this.areaForm.markAllAsTouched();
      return;
    }
    this.isSaving = true;
    const { name, description } = this.areaForm.getRawValue();
    const previousName = this.selectedArea?.name;

    const request$ = this.modalMode === 'edit' && this.selectedArea
      ? this.areasService.update(this.selectedArea.id, { name, description: description || null } as UpdateAreaDto)
      : this.areasService.create({ name, description: description || null } as CreateAreaDto);

    request$.subscribe({
      next: () => {
        // Sincronizar automáticamente el permiso de área con el rol administrador
        this.syncAreaPermission(name, this.modalMode === 'edit' ? previousName : undefined);
        this.isSaving = false;
        this.closeModal();
        this.showAlert('success', `Área ${this.modalMode === 'edit' ? 'actualizada' : 'creada'} correctamente.`);
        this.loadData();
      },
      error: (err) => {
        this.isSaving = false;
        this.showAlert('error', err.error?.message || 'Error al guardar el área.');
      },
    });
  }

  /**
   * Garantiza que en la BD exista un permiso con module = area.name y esté
   * vinculado al rol 'administrador' (role_id 3), tal como exige AREA-ADMIN.md.
   */
  private syncAreaPermission(areaName: string, previousAreaName?: string): void {
    const slug = areaName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

    this.permissionsService.findAll({ limit: 100 }).subscribe({
      next: (permRes) => {
        const existing = permRes.data.find(
          (p) => p.module === areaName || (previousAreaName && p.module === previousAreaName)
        );

        if (existing) {
          if (existing.module !== areaName) {
            this.permissionsService.update(existing.id, {
              module: areaName,
              name: `Administración ${areaName}`,
            }).subscribe({ error: () => {} });
          }
          this.linkPermissionToAdminRole(existing.id);
        } else {
          this.permissionsService.create({
            key: `${slug}.manage`,
            name: `Administración ${areaName}`,
            module: areaName,
            description: `Permiso administrativo para gestionar el área ${areaName}`,
          }).subscribe({
            next: (createdPerm) => {
              this.linkPermissionToAdminRole(createdPerm.id);
            },
            error: () => {},
          });
        }
      },
      error: () => {},
    });
  }

  private linkPermissionToAdminRole(permissionId: number): void {
    this.rolesService.findAll({ limit: 50 }).subscribe({
      next: (rolesRes) => {
        const adminRole = rolesRes.data.find(
          (r) => r.name.toLowerCase() === 'administrador'
        );
        if (!adminRole) return;

        this.rolesService.getPermissions(adminRole.id).subscribe({
          next: (currentPerms: any) => {
            const list: { id: number }[] = Array.isArray(currentPerms)
              ? currentPerms
              : currentPerms?.permissions || [];
            const ids = new Set(list.map((p) => p.id));
            if (!ids.has(permissionId)) {
              ids.add(permissionId);
              this.rolesService.setPermissions(adminRole.id, Array.from(ids)).subscribe({ error: () => {} });
            }
          },
          error: () => {},
        });
      },
      error: () => {},
    });
  }

  isInvalid(field: string): boolean {
    const c = this.areaForm.get(field);
    return !!(c && c.invalid && c.touched);
  }

  getError(field: string): string {
    const c = this.areaForm.get(field);
    if (!c?.errors) return '';
    if (c.errors['required']) return 'Campo requerido.';
    if (c.errors['minlength']) return `Mínimo ${c.errors['minlength'].requiredLength} caracteres.`;
    return 'Campo inválido.';
  }

  loadData(): void {
    this.isLoading = true;
    this.areasService.findAll({ page: this.page, limit: this.limit, q: this.searchTerm || undefined, isActive: this.filterActive }).subscribe({
      next: (res) => { this.areas = res.data; this.total = res.total; this.totalPages = res.totalPages; this.isLoading = false; },
      error: () => { this.showAlert('error', 'Error al cargar áreas.'); this.isLoading = false; },
    });
  }

  onSearch(term: string): void { this.searchInput$.next(term); }
  onFilterChange(value: string): void { this.filterActive = value === '' ? undefined : value === 'true'; this.page = 1; this.loadData(); }
  navigateToNew(): void { this.openCreateModal(); }
  navigateToEdit(id: string): void {
    const a = this.areas.find((item) => item.id === id);
    if (a) {
      this.openEditModal(a);
    } else {
      this.areasService.findById(id).subscribe({
        next: (area) => this.openEditModal(area),
        error: () => this.showAlert('error', 'No se pudo cargar el área.'),
      });
    }
  }

  toggleArea(area: Area): void {
    this.isToggling[area.id] = true;
    this.areasService.toggle(area.id, area.isActive).subscribe({
      next: (updated) => {
        const idx = this.areas.findIndex((a) => a.id === updated.id);
        if (idx !== -1) this.areas[idx] = updated;
        this.isToggling[area.id] = false;
        this.showAlert('success', `Área ${updated.isActive ? 'activada' : 'desactivada'}.`);
      },
      error: () => { this.isToggling[area.id] = false; this.showAlert('error', 'No se pudo cambiar el estado.'); },
    });
  }

  deleteArea(area: Area): void {
    const confirmMsg = `¿Estás seguro de que deseas eliminar el área "${area.name}"?`;
    if (!confirm(confirmMsg)) return;

    this.isDeleting[area.id] = true;
    this.areasService.remove(area.id).subscribe({
      next: () => {
        this.areas = this.areas.filter((a) => a.id !== area.id);
        this.total = Math.max(0, this.total - 1);
        delete this.isDeleting[area.id];
        this.showAlert('success', 'Área eliminada correctamente.');
      },
      error: (err) => {
        delete this.isDeleting[area.id];
        if (err?.status === 409) {
          this.showAlert(
            'error',
            `No se puede eliminar el área "${area.name}" porque todavía tiene recursos asociados. Elimina o mueve esos recursos primero.`
          );
        } else {
          this.showAlert('error', err?.error?.message || 'No se pudo eliminar el área.');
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
  trackById(_: number, area: Area): string { return area.id; }
}

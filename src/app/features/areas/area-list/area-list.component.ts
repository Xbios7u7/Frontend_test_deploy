import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';

import { AreasService, Area, CreateAreaDto, UpdateAreaDto } from '../services/areas.service';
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

    const request$ = this.modalMode === 'edit' && this.selectedArea
      ? this.areasService.update(this.selectedArea.id, { name, description: description || null } as UpdateAreaDto)
      : this.areasService.create({ name, description: description || null } as CreateAreaDto);

    request$.subscribe({
      next: () => {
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
      error: () => {
        delete this.isDeleting[area.id];
        this.showAlert('error', 'No se pudo eliminar el área.');
      },
    });
  }

  goToPage(p: number): void { if (p < 1 || p > this.totalPages) return; this.page = p; this.loadData(); }
  get pages(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  showAlert(type: 'success' | 'error', message: string): void { this.alert = { type, message }; setTimeout(() => (this.alert = null), 3500); }
  trackById(_: number, area: Area): string { return area.id; }
}

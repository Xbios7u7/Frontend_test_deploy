import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AreasService, Area, CreateAreaDto, UpdateAreaDto } from '../services/areas.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-area-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, PageHeaderComponent],
  templateUrl: './area-form.component.html',
  styleUrl: './area-form.component.css',
})
export default class AreaFormComponent implements OnInit {
  form!: FormGroup;
  isLoading = false;
  isSaving = false;
  isEditMode = false;
  areaId: string | null = null;
  alert: { type: 'success' | 'error'; message: string } | null = null;

  constructor(
    private fb: FormBuilder,
    private areasService: AreasService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      name:        ['', [Validators.required, Validators.minLength(2)]],
      description: [''],
    });

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.areaId = idParam;
      this.isEditMode = true;
      this.loadArea(this.areaId);
    }
  }

  private loadArea(id: string): void {
    this.isLoading = true;
    this.areasService.findById(id).subscribe({
      next: (area: Area) => {
        this.form.patchValue({ name: area.name, description: area.description ?? '' });
        this.isLoading = false;
      },
      error: () => { this.showAlert('error', 'No se pudo cargar el área.'); this.isLoading = false; },
    });
  }

  save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.isSaving = true;
    const { name, description } = this.form.getRawValue();

    const request$ = this.isEditMode && this.areaId
      ? this.areasService.update(this.areaId, { name, description: description || null } as UpdateAreaDto)
      : this.areasService.create({ name, description: description || null } as CreateAreaDto);

    request$.subscribe({
      next: () => { this.isSaving = false; this.showAlert('success', `Área ${this.isEditMode ? 'actualizada' : 'creada'}.`); setTimeout(() => this.router.navigate(['/areas']), 1200); },
      error: (err) => { this.isSaving = false; this.showAlert('error', err.error?.message || 'Error al guardar.'); },
    });
  }

  cancel(): void { this.router.navigate(['/areas']); }
  showAlert(type: 'success' | 'error', message: string): void { this.alert = { type, message }; if (type === 'error') setTimeout(() => (this.alert = null), 4000); }
  isInvalid(field: string): boolean { const c = this.form.get(field); return !!(c && c.invalid && c.touched); }
  getError(field: string): string { const c = this.form.get(field); if (!c?.errors) return ''; if (c.errors['required']) return 'Campo requerido.'; if (c.errors['minlength']) return `Mínimo ${c.errors['minlength'].requiredLength} caracteres.`; return 'Campo inválido.'; }
}

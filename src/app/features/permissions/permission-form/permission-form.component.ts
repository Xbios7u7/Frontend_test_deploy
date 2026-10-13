import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { PermissionsService, Permission, CreatePermissionDto, UpdatePermissionDto } from '../services/permissions.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-permission-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, PageHeaderComponent],
  templateUrl: './permission-form.component.html',
  styleUrl: './permission-form.component.css',
})
export default class PermissionFormComponent implements OnInit {
  form!: FormGroup;
  isLoading = false;
  isSaving = false;
  isEditMode = false;
  permissionId: number | null = null;
  alert: { type: 'success' | 'error'; message: string } | null = null;

  constructor(
    private fb: FormBuilder,
    private permissionsService: PermissionsService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      key:    ['', [Validators.required, Validators.pattern(/^[a-z]+(\.[a-z]+)+$/)]],
      name:   ['', [Validators.required, Validators.minLength(3)]],
      module: ['', Validators.required],
    });

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.permissionId = Number(idParam);
      this.isEditMode = true;
      this.loadPermission(this.permissionId);
    }
  }

  private loadPermission(id: number): void {
    this.isLoading = true;
    this.permissionsService.findById(id).subscribe({
      next: (perm: Permission) => {
        this.form.patchValue({ key: perm.key, name: perm.name, module: perm.module });
        this.isLoading = false;
      },
      error: () => { this.showAlert('error', 'No se pudo cargar el permiso.'); this.isLoading = false; },
    });
  }

  save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.isSaving = true;
    const { key, name, module } = this.form.getRawValue();

    const request$ = this.isEditMode && this.permissionId
      ? this.permissionsService.update(this.permissionId, { key, name, module } as UpdatePermissionDto)
      : this.permissionsService.create({ key, name, module } as CreatePermissionDto);

    request$.subscribe({
      next: () => { this.isSaving = false; this.showAlert('success', `Permiso ${this.isEditMode ? 'actualizado' : 'creado'}.`); setTimeout(() => this.router.navigate(['/permissions']), 1200); },
      error: (err) => { this.isSaving = false; this.showAlert('error', err.error?.message || 'Error al guardar.'); },
    });
  }

  cancel(): void { this.router.navigate(['/permissions']); }
  showAlert(type: 'success' | 'error', message: string): void { this.alert = { type, message }; if (type === 'error') setTimeout(() => (this.alert = null), 4000); }
  isInvalid(field: string): boolean { const c = this.form.get(field); return !!(c && c.invalid && c.touched); }
  getError(field: string): string {
    const c = this.form.get(field);
    if (!c?.errors) return '';
    if (c.errors['required']) return 'Campo requerido.';
    if (c.errors['minlength']) return `Mínimo ${c.errors['minlength'].requiredLength} caracteres.`;
    if (c.errors['pattern']) return 'Formato: modulo.accion (ej: users.read)';
    return 'Campo inválido.';
  }
}

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { RolesService, Role, CreateRoleDto, UpdateRoleDto } from '../services/roles.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-role-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, PageHeaderComponent],
  templateUrl: './role-form.component.html',
  styleUrl: './role-form.component.css',
})
export default class RoleFormComponent implements OnInit {
  form!: FormGroup;
  isLoading = false;
  isSaving = false;
  isEditMode = false;
  roleId: number | null = null;
  alert: { type: 'success' | 'error'; message: string } | null = null;

  constructor(
    private fb: FormBuilder,
    private rolesService: RolesService,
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
      this.roleId = Number(idParam);
      this.isEditMode = true;
      this.loadRole(this.roleId);
    }
  }

  private loadRole(id: number): void {
    this.isLoading = true;
    this.rolesService.findById(id).subscribe({
      next: (role: Role) => {
        this.form.patchValue({ name: role.name, description: role.description ?? '' });
        this.isLoading = false;
      },
      error: () => { this.showAlert('error', 'No se pudo cargar el rol.'); this.isLoading = false; },
    });
  }

  save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.isSaving = true;
    const { name, description } = this.form.getRawValue();

    const request$ = this.isEditMode && this.roleId
      ? this.rolesService.update(this.roleId, { name, description: description || null } as UpdateRoleDto)
      : this.rolesService.create({ name, description: description || null } as CreateRoleDto);

    request$.subscribe({
      next: () => { this.isSaving = false; this.showAlert('success', `Rol ${this.isEditMode ? 'actualizado' : 'creado'}.`); setTimeout(() => this.router.navigate(['/roles']), 1200); },
      error: (err) => { this.isSaving = false; this.showAlert('error', err.error?.message || 'Error al guardar.'); },
    });
  }

  cancel(): void { this.router.navigate(['/roles']); }
  showAlert(type: 'success' | 'error', message: string): void { this.alert = { type, message }; if (type === 'error') setTimeout(() => (this.alert = null), 4000); }
  isInvalid(field: string): boolean { const c = this.form.get(field); return !!(c && c.invalid && c.touched); }
  getError(field: string): string { const c = this.form.get(field); if (!c?.errors) return ''; if (c.errors['required']) return 'Campo requerido.'; if (c.errors['minlength']) return `Mínimo ${c.errors['minlength'].requiredLength} caracteres.`; return 'Campo inválido.'; }
}

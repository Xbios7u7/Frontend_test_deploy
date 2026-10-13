import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ResourcesService, Resource, ResourceType, ResourceStatus, CreateResourceDto, UpdateResourceDto } from '../services/resources.service';
import { AreasService, Area } from '../../areas/services/areas.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AuthService } from '../../../core/auth';

@Component({
  selector: 'app-resource-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, PageHeaderComponent],
  templateUrl: './resource-form.component.html',
  styleUrl: './resource-form.component.css',
})
export default class ResourceFormComponent implements OnInit {
  private readonly authService = inject(AuthService);

  form!: FormGroup;
  isLoading = false;
  isSaving = false;
  isEditMode = false;
  resourceId: string | null = null;
  areas: Area[] = [];
  alert: { type: 'success' | 'error'; message: string } | null = null;

  /** Contexto de área para el admin */
  isAreaScoped = false;
  /** Contexto para el usuario normal / operador */
  isUserScoped = false;
  /** Si el selector de área debe estar deshabilitado (area admin y operator) */
  areaLocked = false;

  readonly resourceTypes: ResourceType[] = ['DOCUMENT', 'FILE', 'LINK', 'IMAGE', 'VIDEO', 'SOFTWARE', 'LICENSE', 'EQUIPMENT', 'OTHER'];
  readonly resourceStatuses: ResourceStatus[] = ['ACTIVE', 'INACTIVE', 'ARCHIVED'];

  constructor(
    private fb: FormBuilder,
    private resourcesService: ResourcesService,
    private areasService: AreasService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.detectScope();

    this.form = this.fb.group({
      name:        ['', [Validators.required, Validators.minLength(2)]],
      type:        ['DOCUMENT', Validators.required],
      status:      ['ACTIVE', Validators.required],
      areaId:      [null, Validators.required],
      description: [''],
      url:         [''],
    });

    // Si es area admin o usuario de área, pre-llenar y bloquear el selector de área
    if (this.isAreaScoped || this.isUserScoped) {
      const areaId = this.authService.userAreaId();
      if (areaId) {
        this.form.patchValue({ areaId });
        this.form.get('areaId')?.disable();
        this.areaLocked = true;
      }
    }

    // Cargar áreas para el selector (solo si superadmin)
    if (!this.areaLocked) {
      this.areasService.findAll({ limit: 100 }).subscribe({
        next: (res) => (this.areas = res.data.filter((a) => a.isActive)),
        error: () => {},
      });
    }

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.resourceId = idParam;
      this.isEditMode = true;
      this.loadResource(idParam);
    }
  }

  private detectScope(): void {
    const data = this.route.snapshot.data;
    const url = this.router.url;
    if (data['areaScoped'] || url.startsWith('/mi-area')) {
      this.isAreaScoped = true;
    } else if (data['userScoped'] || url.startsWith('/mis-recursos')) {
      this.isUserScoped = true;
    }
  }

  private loadResource(id: string): void {
    this.isLoading = true;
    const areaId = this.authService.userAreaId();

    let fetch$ = this.resourcesService.findById(id);
    if (this.isAreaScoped && areaId) {
      fetch$ = this.resourcesService.findByIdByArea(areaId, id);
    } else if (this.isUserScoped && areaId) {
      fetch$ = this.resourcesService.findByIdByAreaUser(areaId, id);
    }

    fetch$.subscribe({
      next: (r: Resource) => {
        this.form.patchValue({ name: r.name, type: r.type, status: r.status, areaId: r.areaId, description: r.description ?? '', url: r.url ?? '' });
        this.isLoading = false;
      },
      error: () => { this.showAlert('error', 'No se pudo cargar el recurso.'); this.isLoading = false; },
    });
  }

  save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.isSaving = true;
    const values = this.form.getRawValue();
    const areaId = this.authService.userAreaId() || values.areaId;
    const { name, type, status, description, url } = values;

    const dto = { name, type, status, areaId, description: description || null, url: url || null };
    const updateDto = { name, type, status, description: description || null, url: url || null };

    let request$ = this.isEditMode && this.resourceId
      ? this.resourcesService.update(this.resourceId, updateDto as UpdateResourceDto)
      : this.resourcesService.create(dto as CreateResourceDto);

    if (this.isAreaScoped && areaId) {
      request$ = this.isEditMode && this.resourceId
        ? this.resourcesService.updateByArea(areaId, this.resourceId, updateDto as UpdateResourceDto)
        : this.resourcesService.createByArea(areaId, dto as CreateResourceDto);
    } else if (this.isUserScoped && areaId) {
      request$ = this.isEditMode && this.resourceId
        ? this.resourcesService.updateByAreaUser(areaId, this.resourceId, updateDto as UpdateResourceDto)
        : this.resourcesService.createByAreaUser(areaId, dto as CreateResourceDto);
    }

    const backRoute = this.getBackRoute();

    request$.subscribe({
      next: () => { this.isSaving = false; this.showAlert('success', `Recurso ${this.isEditMode ? 'actualizado' : 'creado'}.`); setTimeout(() => this.router.navigate([backRoute]), 1200); },
      error: (err) => { this.isSaving = false; this.showAlert('error', err.error?.message || 'Error al guardar.'); },
    });
  }

  cancel(): void {
    this.router.navigate([this.getBackRoute()]);
  }

  private getBackRoute(): string {
    if (this.isAreaScoped) return '/mi-area/resources';
    if (this.isUserScoped) return '/mis-recursos';
    return '/resources';
  }

  showAlert(type: 'success' | 'error', message: string): void { this.alert = { type, message }; if (type === 'error') setTimeout(() => (this.alert = null), 4000); }
  isInvalid(field: string): boolean { const c = this.form.get(field); return !!(c && c.invalid && c.touched); }
  getError(field: string): string { const c = this.form.get(field); if (!c?.errors) return ''; if (c.errors['required']) return 'Campo requerido.'; if (c.errors['minlength']) return `Mínimo ${c.errors['minlength'].requiredLength} caracteres.`; return 'Campo inválido.'; }
}

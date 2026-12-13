import { Component, OnInit, OnDestroy, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';

import { ResourcesService, Resource, ResourceAttachedFile, ResourceType, ResourceStatus, CreateResourceDto, UpdateResourceDto } from '../services/resources.service';
import { AreasService, Area } from '../../areas/services/areas.service';
import { UsersService } from '../../users/services/users.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AuthService } from '../../../core/auth';

@Component({
  selector: 'app-resource-list',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, PageHeaderComponent],
  templateUrl: './resource-list.component.html',
  styleUrl: './resource-list.component.css',
})
export default class ResourceListComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly areasService = inject(AreasService);
  private readonly usersService = inject(UsersService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  /* ─── modal de formulario (crear / editar) ─── */
  isFormModalOpen = false;
  formModalMode: 'create' | 'edit' = 'create';
  editingResource: Resource | null = null;
  resourceForm!: FormGroup;
  availableAreas: Area[] = [];
  isSavingResource = false;

  resources: Resource[] = [];
  isLoading = false;
  isDeleting: Record<string, boolean> = {};
  alert: { type: 'success' | 'error'; message: string } | null = null;

  page = 1;
  limit = 20;
  total = 0;
  totalPages = 0;

  searchTerm = '';
  filterType: ResourceType | '' = '';
  filterStatus: ResourceStatus | '' = '';
  filterAreaId = '';

  readonly resourceTypes: ResourceType[] = ['DOCUMENT', 'FILE', 'LINK', 'IMAGE', 'VIDEO', 'SOFTWARE', 'LICENSE', 'EQUIPMENT', 'OTHER'];
  readonly resourceStatuses: ResourceStatus[] = ['ACTIVE', 'INACTIVE', 'ARCHIVED'];

  /** true si estamos en contexto de area admin (ruta /mi-area/resources) */
  isAreaScoped = false;
  /** true si es un usuario normal viendo sus recursos (/mis-recursos) */
  isUserScoped = false;
  /** Título dinámico basado en contexto */
  pageTitle = 'Recursos';
  pageSubtitle = 'Gestión de recursos del sistema';
  /** Si puede crear recursos */
  canCreate = true;

  /** Estado del modal de detalle y descarga */
  isModalOpen = false;
  selectedResource: Resource | null = null;
  isLoadingDetail = false;
  fileDetail: { file?: any; files?: ResourceAttachedFile[]; maxFiles?: number; downloadUrl?: string; url?: string; expiresIn?: number } | null = null;
  imageDetail: { url?: string; expiresIn?: number } | null = null;
  fileFetchNotice: string | null = null;
  copiedId = false;

  /** Estado del visor de imagen a pantalla completa (Lightbox) */
  activeImageViewerUrl: string | null = null;
  activeImageTitle = '';

  /** Diccionarios para resolver nombres legibles en vez de UUIDs */
  areaMap: Map<string, string> = new Map([
    ['b455f6f0-d9ec-4439-ae18-24bfb49c75ea', 'Auditoría y Control Interno'],
    ['7d3ea083-db7a-46f9-80df-e98b37745d54', 'Finanzas y Contabilidad'],
    ['e9177568-f657-448f-8548-3b88aa00d886', 'Innovación y Desarrollo'],
    ['fe8ba8c3-76b7-44c2-acd2-313f5ffb9b8d', 'Operaciones y Logística'],
    ['ffc68f17-f682-4a1b-afd3-f97f7002d61c', 'Recursos Humanos'],
    ['cb7f22f4-7c4a-413d-b6d3-1b4d57247f6f', 'Tecnología e Información (TI)'],
  ]);

  userMap: Map<string, { name: string; email?: string }> = new Map([
    ['07a520ba-f422-4302-967a-5d12d1a76c18', { name: 'Camila Vega', email: 'camila.vega@empresa.com' }],
    ['9b85a724-6216-48ee-ab7d-5be9f269aa28', { name: 'Esteban Morales', email: 'esteban.morales@duocuc.cl' }],
    ['3c66090c-71da-4451-a32c-047915fbd3a7', { name: 'Gonzalo Pinto', email: 'gonzalo.pinto@empresa.com' }],
    ['3e9c4c66-bc2d-4304-909d-1976333d5482', { name: 'Lucas Valenzuela', email: 'lucas.valenzuela@duocuc.cl' }],
    ['dea0e7e1-5cd7-408f-8a08-0f206bf5d81a', { name: 'Ren.campos', email: 'ren.campos@duocuc.cl' }],
    ['5b1da576-b73b-44f7-b8dd-3f4444bfcc96', { name: 'Renato Campos', email: 'renatocamposguzman026@gmail.com' }],
    ['4cf14d06-f959-4948-bf65-32bb3593b30e', { name: 'Sofia Ramirez', email: 'sofia.ramirez@duocuc.cl' }],
    ['6b939ee3-c949-49a5-ba99-bc86b86a3c70', { name: 'Test Auditor', email: 'test.auditor@sgar.local' }],
    ['69d5b41b-3f60-49fa-b184-cdc717de74e2', { name: 'Test Operador', email: 'test.operador@sgar.local' }],
    ['28c48a72-47b9-4160-9d9f-52be8680d2d5', { name: 'Test Usuario', email: 'test.usuario@sgar.local' }],
    ['bc93c88a-84cc-4b64-a028-2b4c57919413', { name: 'Valeria Morales', email: 'valeria.morales@empresa.com' }],
    ['2c7623ee-9878-4b81-a8ca-04365971ef41', { name: 'Xxx.exorde.infernal', email: 'xxx.exorde.infernal@gmail.com' }],
  ]);

  private searchInput$ = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(private resourcesService: ResourcesService, private router: Router) {}

  ngOnInit(): void {
    this.detectScope();
    this.buildResourceForm();
    this.loadCatalogs();
    this.loadData();
    this.searchInput$
      .pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe((q) => { this.searchTerm = q; this.page = 1; this.loadData(); });
  }

  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }

  private loadCatalogs(): void {
    // 1. Obtener datos de la propia sesión activa
    const profile = this.authService.profile();
    if (profile?.area?.id && profile?.area?.name) {
      this.areaMap.set(profile.area.id, profile.area.name);
    }
    if (profile?.id && profile?.name) {
      this.userMap.set(profile.id, { name: profile.name, email: profile.email });
    }

    const areaId = this.authService.userAreaId();

    // 2. Si es superadmin, consultar dinámicamente todas las áreas y usuarios
    if (!this.isAreaScoped && !this.isUserScoped) {
      this.areasService.findAll({ limit: 100 }).subscribe({
        next: (res) => {
          this.availableAreas = res.data.filter((a) => a.isActive);
          res.data.forEach((a) => this.areaMap.set(a.id, a.name));
        },
        error: () => {},
      });

      this.usersService.findAll({ limit: 100 }).subscribe({
        next: (res) => {
          res.data.forEach((u) => this.userMap.set(u.id, { name: u.name, email: u.email }));
        },
        error: () => {},
      });
    } else if (this.isAreaScoped && areaId) {
      // Si es admin de área, consultar usuarios de su área
      this.usersService.findAllByArea(areaId, { limit: 100 }).subscribe({
        next: (res) => {
          res.data.forEach((u) => this.userMap.set(u.id, { name: u.name, email: u.email }));
        },
        error: () => {},
      });
    }
  }

  getAreaName(areaId?: string | null): string {
    if (!areaId) return 'Sin área asignada';
    if (this.areaMap.has(areaId)) return this.areaMap.get(areaId)!;
    const profileArea = this.authService.profile()?.area;
    if (profileArea && profileArea.id === areaId) return profileArea.name;
    return areaId;
  }

  getUserName(userId?: string | null): string {
    if (!userId) return 'Desconocido';
    if (this.userMap.has(userId)) return this.userMap.get(userId)!.name;
    const profile = this.authService.profile();
    if (profile && profile.id === userId) return profile.name;
    return userId;
  }

  getUserEmail(userId?: string | null): string | null {
    if (!userId) return null;
    if (this.userMap.has(userId)) return this.userMap.get(userId)!.email ?? null;
    const profile = this.authService.profile();
    if (profile && profile.id === userId) return profile.email;
    return null;
  }

  private detectScope(): void {
    const data = this.route.snapshot.data;
    const url = this.router.url;

    if (data['areaScoped'] || url.startsWith('/mi-area')) {
      this.isAreaScoped = true;
      this.pageTitle = 'Recursos del Área';
      this.pageSubtitle = `Recursos asignados a ${this.authService.profile()?.area?.name ?? 'tu departamento'}`;
      this.canCreate = true;
    } else if (url.startsWith('/mis-recursos')) {
      this.isUserScoped = true;
      this.pageTitle = 'Mis Recursos';
      this.pageSubtitle = `Recursos de tu área asignada (${this.authService.profile()?.area?.name ?? 'tu departamento'})`;
      this.canCreate = true;
    } else {
      this.pageTitle = 'Recursos';
      this.pageSubtitle = 'Gestión global de recursos del sistema';
      this.canCreate = true;
    }
  }

  loadData(): void {
    this.isLoading = true;

    const params = {
      page: this.page,
      limit: this.limit,
      q: this.searchTerm || undefined,
      type: this.filterType || undefined,
      status: this.filterStatus || undefined,
      areaId: (!this.isAreaScoped && !this.isUserScoped && this.filterAreaId) ? this.filterAreaId : undefined,
    };

    const areaId = this.authService.userAreaId();

    // Decidir qué endpoint usar según el scope
    if (this.isAreaScoped) {
      if (!areaId) {
        this.showAlert('error', 'No se pudo determinar el área asignada.');
        this.isLoading = false;
        return;
      }
      this.resourcesService.findAllByArea(areaId, params).subscribe({
        next: (res) => { this.resources = res.data; this.total = res.total; this.totalPages = res.totalPages; this.isLoading = false; },
        error: () => { this.showAlert('error', 'Error al cargar recursos del área.'); this.isLoading = false; },
      });
    } else if (this.isUserScoped) {
      if (!areaId) {
        this.showAlert('error', 'No se pudo determinar el área asignada.');
        this.isLoading = false;
        return;
      }
      this.resourcesService.findAllByAreaUser(areaId, params).subscribe({
        next: (res) => { this.resources = res.data; this.total = res.total; this.totalPages = res.totalPages; this.isLoading = false; },
        error: () => { this.showAlert('error', 'Error al cargar recursos de tu área.'); this.isLoading = false; },
      });
    } else {
      this.resourcesService.findAll(params).subscribe({
        next: (res) => { this.resources = res.data; this.total = res.total; this.totalPages = res.totalPages; this.isLoading = false; },
        error: () => { this.showAlert('error', 'Error al cargar recursos.'); this.isLoading = false; },
      });
    }
  }

  onSearch(term: string): void { this.searchInput$.next(term); }
  onTypeChange(value: string): void { this.filterType = value as ResourceType | ''; this.page = 1; this.loadData(); }
  onStatusChange(value: string): void { this.filterStatus = value as ResourceStatus | ''; this.page = 1; this.loadData(); }
  onAreaChange(value: string): void { this.filterAreaId = value; this.page = 1; this.loadData(); }

  /* ════════════ modal de formulario (crear / editar) ════════════ */

  private buildResourceForm(): void {
    const defaultAreaId = (this.isAreaScoped || this.isUserScoped) ? this.authService.userAreaId() : null;
    this.resourceForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      type: ['DOCUMENT', Validators.required],
      status: ['ACTIVE', Validators.required],
      areaId: [defaultAreaId, Validators.required],
      url: [''],
      description: [''],
    });
  }

  private loadAvailableAreas(): void {
    this.areasService.findAll({ limit: 100 }).subscribe({
      next: (res) => (this.availableAreas = res.data.filter((a) => a.isActive)),
      error: () => {},
    });
  }

  openCreateModal(): void {
    this.formModalMode = 'create';
    this.editingResource = null;
    const defaultAreaId = (this.isAreaScoped || this.isUserScoped)
      ? this.authService.userAreaId()
      : (this.availableAreas.length > 0 ? this.availableAreas[0].id : null);

    this.resourceForm.reset({
      name: '',
      type: 'DOCUMENT',
      status: 'ACTIVE',
      areaId: defaultAreaId,
      url: '',
      description: '',
    });

    if (this.isAreaScoped || this.isUserScoped) {
      this.resourceForm.get('areaId')?.disable();
    } else {
      this.resourceForm.get('areaId')?.enable();
    }
    this.isFormModalOpen = true;
  }

  openEditModal(r: Resource): void {
    this.formModalMode = 'edit';
    this.editingResource = r;
    this.resourceForm.patchValue({
      name: r.name,
      type: r.type,
      status: r.status,
      areaId: r.areaId,
      url: r.url ?? '',
      description: r.description ?? '',
    });
    this.resourceForm.get('areaId')?.disable();
    this.isFormModalOpen = true;
  }

  closeFormModal(): void {
    this.isFormModalOpen = false;
    this.editingResource = null;
  }

  onFormBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('app-modal-overlay')) {
      this.closeFormModal();
    }
  }

  saveResourceModal(): void {
    if (this.resourceForm.invalid) {
      this.resourceForm.markAllAsTouched();
      return;
    }

    this.isSavingResource = true;
    const val = this.resourceForm.getRawValue();
    const areaId = (this.isAreaScoped || this.isUserScoped) ? this.authService.userAreaId() : val.areaId;

    if (this.formModalMode === 'edit' && this.editingResource) {
      const dto: UpdateResourceDto = {
        name: val.name,
        type: val.type,
        status: val.status,
        description: val.description || null,
        url: val.url || null,
      };

      const update$ = this.isAreaScoped && areaId
        ? this.resourcesService.updateByArea(areaId, this.editingResource.id, dto)
        : this.isUserScoped && areaId
        ? this.resourcesService.updateByAreaUser(areaId, this.editingResource.id, dto)
        : this.resourcesService.update(this.editingResource.id, dto);

      update$.subscribe({
        next: () => {
          this.isSavingResource = false;
          this.closeFormModal();
          this.showAlert('success', 'Recurso actualizado correctamente.');
          this.loadData();
        },
        error: (err) => {
          this.isSavingResource = false;
          this.showAlert('error', err.error?.message || 'Error al actualizar el recurso.');
        },
      });
    } else {
      const dto: CreateResourceDto = {
        areaId: areaId!,
        name: val.name,
        type: val.type,
        status: val.status,
        description: val.description || null,
        url: val.url || null,
      };

      const create$ = this.isAreaScoped && areaId
        ? this.resourcesService.createByArea(areaId, dto)
        : this.isUserScoped && areaId
        ? this.resourcesService.createByAreaUser(areaId, dto)
        : this.resourcesService.create(dto);

      create$.subscribe({
        next: () => {
          this.isSavingResource = false;
          this.closeFormModal();
          this.showAlert('success', 'Recurso creado correctamente.');
          this.loadData();
        },
        error: (err) => {
          this.isSavingResource = false;
          this.showAlert('error', err.error?.message || 'Error al crear el recurso.');
        },
      });
    }
  }

  isResourceInvalid(field: string): boolean {
    const c = this.resourceForm.get(field);
    return !!(c && c.invalid && c.touched);
  }

  getResourceError(field: string): string {
    const c = this.resourceForm.get(field);
    if (!c?.errors) return '';
    if (c.errors['required']) return 'Campo requerido.';
    if (c.errors['minlength']) return `Mínimo ${c.errors['minlength'].requiredLength} caracteres.`;
    return 'Campo inválido.';
  }

  navigateToNew(): void {
    this.openCreateModal();
  }

  navigateToEdit(id: string): void {
    const r = this.resources.find((item) => item.id === id);
    if (r) {
      this.openEditModal(r);
    } else {
      this.resourcesService.findById(id).subscribe({
        next: (res) => this.openEditModal(res),
        error: () => this.showAlert('error', 'No se pudo cargar el recurso.'),
      });
    }
  }

  /** Equivalente a navigateToIndex en Totem: va a la pantalla de upload de archivo */
  navigateToUpload(id: string): void {
    if (this.isAreaScoped) {
      this.router.navigate(['/mi-area/resources', id, 'upload']);
    } else if (this.isUserScoped) {
      this.router.navigate(['/mis-recursos', id, 'upload']);
    } else {
      this.router.navigate(['/resources', id, 'upload']);
    }
  }

  deleteResource(r: Resource): void {
    const confirmMsg = `¿Estás seguro de que deseas eliminar el recurso "${r.name}"?`;
    if (!confirm(confirmMsg)) return;

    this.isDeleting[r.id] = true;
    const areaId = this.authService.userAreaId();
    let action$;
    if (this.isAreaScoped && areaId) {
      action$ = this.resourcesService.removeByArea(areaId, r.id);
    } else if (this.isUserScoped && areaId) {
      action$ = this.resourcesService.removeByAreaUser(areaId, r.id);
    } else {
      action$ = this.resourcesService.remove(r.id);
    }

    action$.subscribe({
      next: () => {
        this.resources = this.resources.filter((item) => item.id !== r.id);
        this.total = Math.max(0, this.total - 1);
        delete this.isDeleting[r.id];
        this.showAlert('success', 'Recurso eliminado correctamente.');
      },
      error: () => {
        delete this.isDeleting[r.id];
        this.showAlert('error', 'No se pudo eliminar el recurso.');
      },
    });
  }

  goToPage(p: number): void { if (p < 1 || p > this.totalPages) return; this.page = p; this.loadData(); }
  get pages(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }

  showAlert(type: 'success' | 'error', message: string): void { this.alert = { type, message }; setTimeout(() => (this.alert = null), 3500); }
  trackById(_: number, r: Resource): string { return r.id; }

  statusLabel(status: ResourceStatus): string {
    return ({ ACTIVE: 'Activo', INACTIVE: 'Inactivo', ARCHIVED: 'Archivado' } as Record<ResourceStatus, string>)[status] ?? status;
  }

  /* ════════════════ MODAL DE DETALLE Y DESCARGA ════════════════ */

  openDetailModal(r: Resource): void {
    this.selectedResource = { ...r };
    this.isModalOpen = true;
    this.isLoadingDetail = false;
    this.fileDetail = null;
    this.imageDetail = null;
    this.fileFetchNotice = null;

    const areaId = this.authService.userAreaId();
    let fetch$;
    if (this.isAreaScoped && areaId) {
      fetch$ = this.resourcesService.findByIdByArea(areaId, r.id);
    } else if (this.isUserScoped && areaId) {
      fetch$ = this.resourcesService.findByIdByAreaUser(areaId, r.id);
    } else {
      fetch$ = this.resourcesService.findById(r.id);
    }

    fetch$.subscribe({
      next: (fresh) => {
        const resolved = fresh ? { ...this.selectedResource!, ...fresh } : this.selectedResource!;
        this.selectedResource = resolved;
        this.loadAttachedMedia(resolved);
      },
      error: () => {
        if (this.selectedResource) {
          this.loadAttachedMedia(this.selectedResource);
        }
      },
    });
  }

  private loadAttachedMedia(r: Resource): void {
    const areaId = this.authService.userAreaId();
    const area = (this.isAreaScoped || this.isUserScoped) && areaId ? areaId : undefined;

    if (r.originalFileName || r.s3Key || r.url) {
      this.resourcesService.getFile(r.id, area).subscribe({
        next: (res) => {
          this.fileDetail = res;
        },
        error: () => {
          // Si no hay respuesta o falla S3, se conserva la información de la entidad
        },
      });
    }

    // Cargar imagen o portada solo si el recurso tiene portada en S3
    const hasCover = Boolean((r as any).imageS3Key || (r as any).image_s3_key || r.coverImageUrl);
    if (hasCover) {
      this.resourcesService.getImage(r.id, area).subscribe({
        next: (res) => {
          this.imageDetail = res;
        },
        error: () => {
          this.imageDetail = null;
        },
      });
    }
  }

  closeDetailModal(): void {
    this.isModalOpen = false;
    this.selectedResource = null;
    this.fileDetail = null;
    this.imageDetail = null;
    this.fileFetchNotice = null;
  }

  /* ──────────────── VISOR DE IMAGEN (LIGHTBOX) ──────────────── */

  openImageViewer(url?: string | null, title?: string): void {
    if (url) {
      this.activeImageViewerUrl = url;
      this.activeImageTitle = title || this.selectedResource?.name || 'Imagen';
    }
  }

  closeImageViewer(): void {
    this.activeImageViewerUrl = null;
    this.activeImageTitle = '';
  }

  isImageMime(mime?: string | null): boolean {
    if (!mime) return false;
    return mime.startsWith('image/');
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.activeImageViewerUrl) {
      this.closeImageViewer();
    } else if (this.isModalOpen) {
      this.closeDetailModal();
    }
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('modal-overlay')) {
      this.closeDetailModal();
    }
  }

  copyToClipboard(text: string): void {
    navigator.clipboard.writeText(text).then(() => {
      this.copiedId = true;
      setTimeout(() => (this.copiedId = false), 2000);
    });
  }

  formatFileSize(bytes: number | null | undefined): string {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  getResourceIcon(type?: ResourceType): string {
    switch (type) {
      case 'DOCUMENT': return 'description';
      case 'IMAGE': return 'image';
      case 'VIDEO': return 'videocam';
      case 'SOFTWARE': return 'terminal';
      case 'LICENSE': return 'vpn_key';
      case 'EQUIPMENT': return 'devices';
      case 'LINK': return 'link';
      case 'FILE':
      default: return 'insert_drive_file';
    }
  }

  getFileIcon(mime?: string | null): string {
    if (!mime) return 'insert_drive_file';
    if (mime.includes('pdf')) return 'picture_as_pdf';
    if (mime.includes('image')) return 'image';
    if (mime.includes('video')) return 'movie';
    if (mime.includes('zip') || mime.includes('compressed')) return 'folder_zip';
    if (mime.includes('json') || mime.includes('text')) return 'article';
    return 'insert_drive_file';
  }

  triggerDownload(resource: Resource): void {
    if (this.fileDetail?.downloadUrl) {
      window.open(this.fileDetail.downloadUrl, '_blank');
      return;
    }
    if (resource.url) {
      window.open(resource.url, '_blank');
      return;
    }
    this.downloadSampleFile(resource);
  }

  downloadSampleFile(resource: Resource): void {
    const filename = resource.originalFileName || `${resource.name.toLowerCase().replace(/\s+/g, '_')}.txt`;
    const content = `Recurso: ${resource.name}\nTipo: ${resource.type}\nEstado: ${resource.status}\nDescripción: ${resource.description || 'N/A'}\nÁrea ID: ${resource.areaId}\nID Recurso: ${resource.id}\nCreado: ${resource.createdAt}\n`;
    const blob = new Blob([content], { type: resource.mimeType || 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.showAlert('success', `Descargando archivo: ${filename}`);
  }
}

import { Component, OnInit, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';

import { ResourcesService, Resource, ResourceAttachedFile } from '../services/resources.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AuthService } from '../../../core/auth';

/**
 * Componente equivalente a collaborator-image de Totem.
 * Maneja el upload del archivo principal y la imagen de portada de un recurso.
 * Usa drag & drop + selección de archivo nativa.
 */
@Component({
  selector: 'app-resource-upload',
  standalone: true,
  imports: [CommonModule, PageHeaderComponent],
  templateUrl: './resource-upload.component.html',
  styleUrl: './resource-upload.component.css',
})
export default class ResourceUploadComponent implements OnInit {
  private readonly authService = inject(AuthService);
  resource: Resource | null = null;
  isLoading = false;
  isUploadingFile = false;
  isUploadingCover = false;
  isDraggingFile = false;
  isDraggingCover = false;
  coverPreviewUrl: string | null = null;
  activeImageViewerUrl: string | null = null;
  fileDownloadUrl: string | null = null;
  attachedFiles: ResourceAttachedFile[] = [];
  maxFiles = 5;
  alert: { type: 'success' | 'error'; message: string } | null = null;
  resourceId = '';
  isAreaScoped = false;
  isUserScoped = false;

  constructor(
    private resourcesService: ResourcesService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    const url = this.router.url;
    if (url.includes('/mi-area')) {
      this.isAreaScoped = true;
    } else if (url.includes('/mis-recursos')) {
      this.isUserScoped = true;
    } else if (this.authService.isAreaAdmin() && !this.authService.isSuperAdmin()) {
      const id = this.route.snapshot.paramMap.get('id');
      if (id) {
        this.router.navigate(['/mi-area/resources', id, 'upload'], { replaceUrl: true });
        return;
      }
      this.isAreaScoped = true;
    } else if (this.authService.isAreaUser() && !this.authService.isSuperAdmin()) {
      const id = this.route.snapshot.paramMap.get('id');
      if (id) {
        this.router.navigate(['/mis-recursos', id, 'upload'], { replaceUrl: true });
        return;
      }
      this.isUserScoped = true;
    }

    this.resourceId = this.route.snapshot.paramMap.get('id') ?? '';
    if (!this.resourceId) {
      this.showAlert('error', 'ID de recurso no especificado.');
      return;
    }
    this.loadResource(true);
  }

  private getEffectiveArea(): string | undefined {
    return (this.isAreaScoped || this.isUserScoped) ? this.authService.userAreaId() ?? undefined : undefined;
  }

  loadResource(initial = false): void {
    if (initial) this.isLoading = true;
    const areaId = this.getEffectiveArea();

    let fetch$ = this.resourcesService.findById(this.resourceId);
    if (this.isAreaScoped && areaId) {
      fetch$ = this.resourcesService.findByIdByArea(areaId, this.resourceId);
    } else if (this.isUserScoped && areaId) {
      fetch$ = this.resourcesService.findByIdByAreaUser(areaId, this.resourceId);
    }

    fetch$.subscribe({
      next: (r) => {
        this.resource = r;
        this.isLoading = false;

        // Cargar archivos adjuntos o link
        if (r.url && !r.s3Key && !r.originalFileName) {
          this.fileDownloadUrl = r.url;
          this.attachedFiles = [];
        } else if (r.originalFileName || r.s3Key) {
          this.resourcesService.getFile(this.resourceId, areaId).subscribe({
            next: (fileRes) => {
              this.fileDownloadUrl = fileRes.downloadUrl ?? fileRes.url ?? null;
              if (fileRes.maxFiles) this.maxFiles = fileRes.maxFiles;
              if (Array.isArray(fileRes.files) && fileRes.files.length > 0) {
                this.attachedFiles = fileRes.files;
              } else if (r.originalFileName) {
                this.attachedFiles = [
                  {
                    id: 'legacy',
                    originalFileName: r.originalFileName,
                    mimeType: r.mimeType ?? 'application/octet-stream',
                    fileSize: r.fileSize ?? 0,
                    downloadUrl: this.fileDownloadUrl ?? undefined,
                  },
                ];
              } else {
                this.attachedFiles = [];
              }
            },
            error: () => {
              this.fileDownloadUrl = null;
              this.attachedFiles = r.originalFileName
                ? [
                    {
                      id: 'legacy',
                      originalFileName: r.originalFileName,
                      mimeType: r.mimeType ?? 'application/octet-stream',
                      fileSize: r.fileSize ?? 0,
                    },
                  ]
                : [];
            },
          });
        } else {
          this.fileDownloadUrl = null;
          this.attachedFiles = [];
        }

        // Cargar portada si existe
        const hasCoverImage = !!((r as any).imageS3Key || (r as any).image_s3_key || (r.type === 'IMAGE' && r.s3Key));
        if (hasCoverImage) {
          this.resourcesService.getImage(this.resourceId, areaId).subscribe({
            next: (imgRes) => {
              this.coverPreviewUrl = imgRes.url;
            },
            error: () => {
              this.coverPreviewUrl = r.coverImageUrl || null;
            },
          });
        } else {
          this.coverPreviewUrl = r.coverImageUrl || null;
        }
      },
      error: (err) => {
        const msg = err?.status === 403
          ? 'No tienes permisos para gestionar este recurso.'
          : err?.status === 404
          ? 'El recurso no existe o fue eliminado.'
          : 'No se pudo cargar el recurso.';
        this.showAlert('error', msg);
        this.isLoading = false;
      },
    });
  }

  /* ─────────────────── Archivo principal ─────────────────── */

  onFileDragOver(e: DragEvent): void { e.preventDefault(); this.isDraggingFile = true; }
  onFileDragLeave(): void { this.isDraggingFile = false; }

  onFileDrop(e: DragEvent): void {
    e.preventDefault();
    this.isDraggingFile = false;
    const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
    if (files.length > 0) this.uploadFiles(files);
  }

  onFileSelected(e: Event): void {
    const input = e.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    if (files.length > 0) {
      this.uploadFiles(files);
      input.value = '';
    }
  }

  uploadFile(file: File): void {
    this.uploadFiles([file]);
  }

  uploadFiles(files: File[]): void {
    const remaining = Math.max(0, this.maxFiles - this.attachedFiles.length);
    if (remaining === 0) {
      this.showAlert('error', `Este recurso ya alcanzó el límite máximo de ${this.maxFiles} archivos.`);
      return;
    }
    if (files.length > remaining) {
      this.showAlert(
        'error',
        `Solo puedes agregar ${remaining} archivo(s) más (límite máximo: ${this.maxFiles}).`
      );
      return;
    }

    this.isUploadingFile = true;
    const areaId = this.getEffectiveArea();
    this.resourcesService.uploadFiles(this.resourceId, files, areaId).subscribe({
      next: () => {
        this.isUploadingFile = false;
        this.showAlert(
          'success',
          files.length === 1
            ? 'Archivo subido correctamente.'
            : `Se subieron ${files.length} archivos correctamente.`
        );
        this.loadResource();
      },
      error: (err) => {
        this.isUploadingFile = false;
        const msg = err.error?.message || 'Error al subir los archivos.';
        this.showAlert('error', Array.isArray(msg) ? msg.join(', ') : msg);
      },
    });
  }

  removeSingleFile(file: ResourceAttachedFile): void {
    if (!confirm(`¿Deseas eliminar el archivo "${file.originalFileName}"?`)) return;
    const areaId = this.getEffectiveArea();
    const req$ = file.id && file.id !== 'legacy'
      ? this.resourcesService.deleteFileById(this.resourceId, file.id, areaId)
      : this.resourcesService.deleteFile(this.resourceId, areaId);
    req$.subscribe({
      next: () => {
        this.showAlert('success', 'Archivo eliminado.');
        this.loadResource();
      },
      error: () => this.showAlert('error', 'Error al eliminar el archivo.'),
    });
  }

  removeFile(): void {
    if (!confirm('¿Deseas eliminar todos los archivos adjuntos de este recurso?')) return;
    const areaId = this.getEffectiveArea();
    this.resourcesService.deleteFile(this.resourceId, areaId).subscribe({
      next: () => {
        this.showAlert('success', 'Archivos eliminados.');
        this.loadResource();
      },
      error: () => this.showAlert('error', 'Error al eliminar los archivos.'),
    });
  }

  /* ─────────────────── Portada ─────────────────── */

  onCoverDragOver(e: DragEvent): void { e.preventDefault(); this.isDraggingCover = true; }
  onCoverDragLeave(): void { this.isDraggingCover = false; }

  onCoverDrop(e: DragEvent): void {
    e.preventDefault();
    this.isDraggingCover = false;
    const file = e.dataTransfer?.files[0];
    if (file) this.uploadCover(file);
  }

  onCoverSelected(e: Event): void {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.uploadCover(file);
      input.value = '';
    }
  }

  uploadCover(file: File): void {
    this.isUploadingCover = true;
    const areaId = this.getEffectiveArea();
    this.resourcesService.uploadCover(this.resourceId, file, areaId).subscribe({
      next: () => {
        this.isUploadingCover = false;
        this.showAlert('success', 'Portada actualizada correctamente.');
        this.loadResource();
      },
      error: (err) => {
        this.isUploadingCover = false;
        const msg = err.error?.message || 'Error al subir la portada.';
        this.showAlert('error', Array.isArray(msg) ? msg.join(', ') : msg);
      },
    });
  }

  removeCover(): void {
    if (!confirm('¿Deseas eliminar la foto de portada?')) return;
    const areaId = this.getEffectiveArea();
    this.resourcesService.deleteImage(this.resourceId, areaId).subscribe({
      next: () => {
        this.showAlert('success', 'Portada eliminada.');
        this.loadResource();
      },
      error: () => this.showAlert('error', 'Error al eliminar la portada.'),
    });
  }

  /* ─────────────────── visor de imagen (lightbox) ─────────────────── */

  openImageViewer(url?: string | null): void {
    if (url) this.activeImageViewerUrl = url;
  }

  closeImageViewer(): void {
    this.activeImageViewerUrl = null;
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.activeImageViewerUrl) this.closeImageViewer();
  }

  /* ─────────────────── helpers ─────────────────── */

  back(): void {
    if (this.isAreaScoped) this.router.navigate(['/mi-area/resources']);
    else if (this.isUserScoped) this.router.navigate(['/mis-recursos']);
    else this.router.navigate(['/resources']);
  }

  showAlert(type: 'success' | 'error', message: string): void {
    this.alert = { type, message };
    setTimeout(() => (this.alert = null), 4000);
  }

  formatSize(bytes: number | null): string {
    if (!bytes) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}

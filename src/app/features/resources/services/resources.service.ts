import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth/auth.service';

/* ═══════════════════════════════ INTERFACES ════════════════════════════════ */

export type ResourceType =
  | 'DOCUMENT' | 'FILE' | 'LINK' | 'IMAGE' | 'VIDEO'
  | 'SOFTWARE' | 'LICENSE' | 'EQUIPMENT' | 'OTHER';

export type ResourceStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';

export interface ResourceAttachedFile {
  id: string;
  bucket?: string;
  key?: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  downloadUrl?: string;
  createdAt?: string;
}

export interface Resource {
  id: string;       // UUID
  areaId: string;
  name: string;
  type: ResourceType;
  status: ResourceStatus;
  description: string | null;
  url: string | null;
  s3Bucket: string | null;
  s3Key: string | null;
  originalFileName: string | null;
  mimeType: string | null;
  fileSize: number | null;
  coverImageUrl: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateResourceDto {
  areaId: string;
  name: string;
  type: ResourceType;
  status?: ResourceStatus;
  description?: string | null;
  url?: string | null;
}

export interface UpdateResourceDto {
  name?: string;
  type?: ResourceType;
  status?: ResourceStatus;
  description?: string | null;
  url?: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ListResourcesParams {
  page?: number;
  limit?: number;
  q?: string;
  type?: ResourceType;
  status?: ResourceStatus;
  areaId?: string;
  sortBy?: string;
  order?: 'ASC' | 'DESC';
}

/* ═══════════════════════════════ SERVICIO ══════════════════════════════════ */

@Injectable({ providedIn: 'root' })
export class ResourcesService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);

  /** Base del microservicio de recursos (puerto 3003) */
  private readonly baseUrl = `${environment.apis.resources}/admin/resources`;

  /** URL para operaciones de área-admin */
  private areaAdminUrl(area: string): string {
    return `${environment.apis.resources}/area-admin/areas/${encodeURIComponent(area)}/resources`;
  }

  /** URL para operaciones de área-user (usuario normal) */
  private areaUserUrl(area: string): string {
    return `${environment.apis.resources}/area-user/areas/${encodeURIComponent(area)}/resources`;
  }

  /* ─────────────────────── CRUD (superadmin) ─────────────────────── */

  /** GET /admin/resources */
  findAll(params: ListResourcesParams = {}): Observable<PaginatedResponse<Resource>> {
    let httpParams = new HttpParams()
      .set('page', params.page ?? 1)
      .set('limit', params.limit ?? 20);

    if (params.q) httpParams = httpParams.set('q', params.q);
    if (params.type) httpParams = httpParams.set('type', params.type);
    if (params.status) httpParams = httpParams.set('status', params.status);
    if (params.areaId) httpParams = httpParams.set('areaId', params.areaId);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.order) httpParams = httpParams.set('order', params.order);

    return this.http.get<PaginatedResponse<Resource>>(this.baseUrl, { params: httpParams });
  }

  /** GET /admin/resources/:id */
  findById(id: string): Observable<Resource> {
    return this.http.get<Resource>(`${this.baseUrl}/${id}`);
  }

  /** POST /admin/resources */
  create(dto: CreateResourceDto): Observable<Resource> {
    return this.http.post<Resource>(this.baseUrl, dto);
  }

  /** PATCH /admin/resources/:id */
  update(id: string, dto: UpdateResourceDto): Observable<Resource> {
    return this.http.patch<Resource>(`${this.baseUrl}/${id}`, dto);
  }

  /** DELETE /admin/resources/:id */
  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  /* ─────────────────────── CRUD (area-admin, AREA-ADMIN.md) ─────────────────────── */

  /** GET /area-admin/areas/:area/resources */
  findAllByArea(area: string, params: ListResourcesParams = {}): Observable<PaginatedResponse<Resource>> {
    let httpParams = new HttpParams()
      .set('page', params.page ?? 1)
      .set('limit', params.limit ?? 20);

    if (params.q) httpParams = httpParams.set('q', params.q);
    if (params.type) httpParams = httpParams.set('type', params.type);
    if (params.status) httpParams = httpParams.set('status', params.status);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.order) httpParams = httpParams.set('order', params.order);

    return this.http.get<PaginatedResponse<Resource>>(this.areaAdminUrl(area), { params: httpParams });
  }

  /** GET /area-admin/areas/:area/resources/:id */
  findByIdByArea(area: string, id: string): Observable<Resource> {
    return this.http.get<Resource>(`${this.areaAdminUrl(area)}/${id}`);
  }

  /** POST /area-admin/areas/:area/resources */
  createByArea(area: string, dto: CreateResourceDto): Observable<Resource> {
    return this.http.post<Resource>(this.areaAdminUrl(area), dto);
  }

  /** PATCH /area-admin/areas/:area/resources/:id */
  updateByArea(area: string, id: string, dto: UpdateResourceDto): Observable<Resource> {
    return this.http.patch<Resource>(`${this.areaAdminUrl(area)}/${id}`, dto);
  }

  /** DELETE /area-admin/areas/:area/resources/:id */
  removeByArea(area: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.areaAdminUrl(area)}/${id}`);
  }

  /* ─────────────────────── CRUD (area-user, AREA-USER.md) ─────────────────────── */

  /** GET /area-user/areas/:area/resources */
  findAllByAreaUser(area: string, params: ListResourcesParams = {}): Observable<PaginatedResponse<Resource>> {
    let httpParams = new HttpParams()
      .set('page', params.page ?? 1)
      .set('limit', params.limit ?? 20);

    if (params.q) httpParams = httpParams.set('q', params.q);
    if (params.type) httpParams = httpParams.set('type', params.type);
    if (params.status) httpParams = httpParams.set('status', params.status);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.order) httpParams = httpParams.set('order', params.order);

    return this.http.get<PaginatedResponse<Resource>>(this.areaUserUrl(area), { params: httpParams });
  }

  /** GET /area-user/areas/:area/resources/:id */
  findByIdByAreaUser(area: string, id: string): Observable<Resource> {
    return this.http.get<Resource>(`${this.areaUserUrl(area)}/${id}`);
  }

  /** POST /area-user/areas/:area/resources */
  createByAreaUser(area: string, dto: CreateResourceDto): Observable<Resource> {
    return this.http.post<Resource>(this.areaUserUrl(area), dto);
  }

  /** PATCH /area-user/areas/:area/resources/:id */
  updateByAreaUser(area: string, id: string, dto: UpdateResourceDto): Observable<Resource> {
    return this.http.patch<Resource>(`${this.areaUserUrl(area)}/${id}`, dto);
  }

  /** DELETE /area-user/areas/:area/resources/:id */
  removeByAreaUser(area: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.areaUserUrl(area)}/${id}`);
  }

  /* ─────────────────────── UPLOAD DE ARCHIVOS (IMAGES.md) ─────────────────────── */

  private resolveFileEndpoint(id: string, area?: string): string {
    if (!area) {
      return `${environment.apis.resources}/admin/resources/${id}/file`;
    }
    const isAreaAdmin = this.authService.isAreaAdmin();
    const prefix = isAreaAdmin ? 'area-admin' : 'area-user';
    return `${environment.apis.resources}/${prefix}/areas/${encodeURIComponent(area)}/resources/${id}/file`;
  }

  private resolveFilesEndpoint(id: string, area?: string): string {
    if (!area) {
      return `${environment.apis.resources}/admin/resources/${id}/files`;
    }
    const isAreaAdmin = this.authService.isAreaAdmin();
    const prefix = isAreaAdmin ? 'area-admin' : 'area-user';
    return `${environment.apis.resources}/${prefix}/areas/${encodeURIComponent(area)}/resources/${id}/files`;
  }

  private resolveImageEndpoint(id: string, area?: string): string {
    if (!area) {
      return `${environment.apis.resources}/admin/resources/${id}/image`;
    }
    const isAreaAdmin = this.authService.isAreaAdmin();
    const prefix = isAreaAdmin ? 'area-admin' : 'area-user';
    return `${environment.apis.resources}/${prefix}/areas/${encodeURIComponent(area)}/resources/${id}/image`;
  }

  /**
   * PUT /admin/resources/:id/file o /area-admin/areas/:area/resources/:id/file
   * Sube un archivo al recurso (hasta 5 archivos acumulados).
   */
  uploadFile(id: string, file: File, area?: string): Observable<any> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.put<any>(this.resolveFileEndpoint(id, area), formData);
  }

  /**
   * POST /admin/resources/:id/files o /area-admin/areas/:area/resources/:id/files
   * Sube uno o varios archivos al recurso (máximo 5 en total).
   */
  uploadFiles(id: string, files: File[], area?: string): Observable<ResourceAttachedFile[]> {
    const formData = new FormData();
    for (const file of files) {
      formData.append('files', file, file.name);
    }
    return this.http.post<ResourceAttachedFile[]>(this.resolveFilesEndpoint(id, area), formData);
  }

  /**
   * PUT /admin/resources/:id/image o /area-admin/areas/:area/resources/:id/image
   * Sube o reemplaza la foto/portada del recurso.
   */
  uploadImage(id: string, file: File, area?: string): Observable<any> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.put<any>(this.resolveImageEndpoint(id, area), formData);
  }

  /** Alias para uploadImage compatible con vistas anteriores */
  uploadCover(id: string, file: File, area?: string): Observable<any> {
    return this.uploadImage(id, file, area);
  }

  /**
   * PUT /resources/:id/url — asocia una URL al recurso.
   */
  updateUrl(id: string, url: string, area?: string): Observable<Resource> {
    const endpoint = area
      ? `${environment.apis.resources}/${this.authService.isAreaAdmin() ? 'area-admin' : 'area-user'}/areas/${encodeURIComponent(area)}/resources/${id}/url`
      : `${environment.apis.resources}/admin/resources/${id}/url`;
    return this.http.put<Resource>(endpoint, { url });
  }

  /**
   * DELETE — elimina todos los archivos del recurso.
   */
  deleteFile(id: string, area?: string): Observable<void> {
    return this.http.delete<void>(this.resolveFileEndpoint(id, area));
  }

  /**
   * DELETE — elimina un archivo específico por su ID.
   */
  deleteFileById(id: string, fileId: string, area?: string): Observable<void> {
    return this.http.delete<void>(`${this.resolveFilesEndpoint(id, area)}/${encodeURIComponent(fileId)}`);
  }

  /**
   * DELETE — elimina la portada del recurso.
   */
  deleteImage(id: string, area?: string): Observable<void> {
    return this.http.delete<void>(this.resolveImageEndpoint(id, area));
  }

  private normalizeMediaUrl(url?: string): string | undefined {
    if (!url) return url;
    return url.replace('//s3:9000', '//127.0.0.1:9000').replace('//localhost:9000', '//127.0.0.1:9000');
  }

  /**
   * GET — consulta contenido de los archivos adjuntos o enlace firmado.
   */
  getFile(id: string, area?: string): Observable<{ file?: any; files?: ResourceAttachedFile[]; maxFiles?: number; downloadUrl?: string; url?: string; expiresIn?: number }> {
    return this.http.get<any>(this.resolveFileEndpoint(id, area)).pipe(
      map((res) => {
        if (res?.downloadUrl) {
          res.downloadUrl = this.normalizeMediaUrl(res.downloadUrl);
        }
        if (Array.isArray(res?.files)) {
          res.files = res.files.map((f: ResourceAttachedFile) => ({
            ...f,
            downloadUrl: this.normalizeMediaUrl(f.downloadUrl),
          }));
        }
        return res;
      })
    );
  }

  /**
   * GET — consulta metadatos y URL firmada de la portada.
   */
  getImage(id: string, area?: string): Observable<{ url: string; expiresIn: number; [key: string]: any }> {
    return this.http.get<any>(this.resolveImageEndpoint(id, area)).pipe(
      map((res) => {
        if (res?.url) {
          res.url = this.normalizeMediaUrl(res.url);
        }
        return res;
      })
    );
  }
}

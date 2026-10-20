import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

/* ═══════════════════════════════ INTERFACES ════════════════════════════════ */

export interface Permission {
  id: number;
  key: string;     // e.g. 'users.read'
  name: string;
  module: string;  // e.g. 'users'
  description?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePermissionDto {
  key: string;
  name: string;
  module: string;
  description?: string | null;
}

export interface UpdatePermissionDto {
  key?: string;
  name?: string;
  module?: string;
  description?: string | null;
  isActive?: boolean;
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

export interface ListPermissionsParams {
  page?: number;
  limit?: number;
  q?: string;
  module?: string;
  sortBy?: string;
  order?: 'ASC' | 'DESC';
  isActive?: boolean;
}

/* ═══════════════════════════════ SERVICIO ══════════════════════════════════ */

@Injectable({ providedIn: 'root' })
export class PermissionsService {
  private readonly http = inject(HttpClient);

  /** Base del microservicio de permisos (puerto 3002) */
  private readonly baseUrl = `${environment.apis.permissions}/admin/permissions`;

  /* ─────────────────────── CRUD ─────────────────────── */

  /** GET /admin/permissions?page=1&limit=20 */
  findAll(params: ListPermissionsParams = {}): Observable<PaginatedResponse<Permission>> {
    let httpParams = new HttpParams()
      .set('page', params.page ?? 1)
      .set('limit', params.limit ?? 20);

    if (params.q) httpParams = httpParams.set('q', params.q);
    if (params.module) httpParams = httpParams.set('module', params.module);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.order) httpParams = httpParams.set('order', params.order);
    if (params.isActive !== undefined) httpParams = httpParams.set('isActive', params.isActive);

    return this.http.get<PaginatedResponse<Permission>>(this.baseUrl, { params: httpParams });
  }

  /** GET /admin/permissions/:id */
  findById(id: number): Observable<Permission> {
    return this.http.get<Permission>(`${this.baseUrl}/${id}`);
  }

  /** POST /admin/permissions */
  create(dto: CreatePermissionDto): Observable<Permission> {
    return this.http.post<Permission>(this.baseUrl, dto);
  }

  /** PATCH /admin/permissions/:id */
  update(id: number, dto: UpdatePermissionDto): Observable<Permission> {
    return this.http.patch<Permission>(`${this.baseUrl}/${id}`, dto);
  }

  /** DELETE /admin/permissions/:id */
  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  /* ─────────────────────── ACTIVATE / DEACTIVATE ─────────────────────── */

  /** PATCH /admin/permissions/:id/activate */
  activate(id: number): Observable<Permission> {
    return this.http.patch<Permission>(`${this.baseUrl}/${id}/activate`, {});
  }

  /** PATCH /admin/permissions/:id/deactivate */
  deactivate(id: number): Observable<Permission> {
    return this.http.patch<Permission>(`${this.baseUrl}/${id}/deactivate`, {});
  }

  /** Helper toggle */
  toggle(id: number, currentlyActive: boolean): Observable<Permission> {
    return currentlyActive ? this.deactivate(id) : this.activate(id);
  }
}

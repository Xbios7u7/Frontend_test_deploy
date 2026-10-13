import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

/* ═══════════════════════════════ INTERFACES ════════════════════════════════ */

export interface Role {
  id: number;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRoleDto {
  name: string;
  description?: string | null;
  isActive?: boolean;
}

export interface UpdateRoleDto {
  name?: string;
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

export interface ListRolesParams {
  page?: number;
  limit?: number;
  q?: string;
  sortBy?: string;
  order?: 'ASC' | 'DESC';
  isActive?: boolean;
}

export interface RoleWithPermissions extends Role {
  permissions: { id: number; key: string; name: string; module: string }[];
}

/* ═══════════════════════════════ SERVICIO ══════════════════════════════════ */

@Injectable({ providedIn: 'root' })
export class RolesService {
  private readonly http = inject(HttpClient);

  /** Base del microservicio de roles (puerto 3001) */
  private readonly baseUrl = `${environment.apis.roles}/admin/roles`;

  /* ─────────────────────── CRUD ─────────────────────── */

  /** GET /admin/roles?page=1&limit=20 */
  findAll(params: ListRolesParams = {}): Observable<PaginatedResponse<Role>> {
    let httpParams = new HttpParams()
      .set('page', params.page ?? 1)
      .set('limit', params.limit ?? 20);

    if (params.q) httpParams = httpParams.set('q', params.q);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.order) httpParams = httpParams.set('order', params.order);
    if (params.isActive !== undefined) httpParams = httpParams.set('isActive', params.isActive);

    return this.http.get<PaginatedResponse<Role>>(this.baseUrl, { params: httpParams });
  }

  /** GET /admin/roles/:id */
  findById(id: number): Observable<Role> {
    return this.http.get<Role>(`${this.baseUrl}/${id}`);
  }

  /** POST /admin/roles */
  create(dto: CreateRoleDto): Observable<Role> {
    return this.http.post<Role>(this.baseUrl, dto);
  }

  /** PATCH /admin/roles/:id */
  update(id: number, dto: UpdateRoleDto): Observable<Role> {
    return this.http.patch<Role>(`${this.baseUrl}/${id}`, dto);
  }

  /** DELETE /admin/roles/:id */
  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  /* ─────────────────────── ACTIVATE / DEACTIVATE ─────────────────────── */

  /** PATCH /admin/roles/:id/activate */
  activate(id: number): Observable<Role> {
    return this.http.patch<Role>(`${this.baseUrl}/${id}/activate`, {});
  }

  /** PATCH /admin/roles/:id/deactivate */
  deactivate(id: number): Observable<Role> {
    return this.http.patch<Role>(`${this.baseUrl}/${id}/deactivate`, {});
  }

  /** Helper toggle */
  toggle(id: number, currentlyActive: boolean): Observable<Role> {
    return currentlyActive ? this.deactivate(id) : this.activate(id);
  }

  /* ─────────────────────── PERMISOS ─────────────────────── */

  /** GET /admin/roles/:id/permissions — permisos asignados al rol */
  getPermissions(id: number): Observable<RoleWithPermissions> {
    return this.http.get<RoleWithPermissions>(`${this.baseUrl}/${id}/permissions`);
  }

  /**
   * PUT /admin/roles/:id/permissions
   * Reemplaza la asignación completa. [] elimina todos los permisos.
   */
  setPermissions(id: number, permissionIds: number[]): Observable<RoleWithPermissions> {
    return this.http.put<RoleWithPermissions>(`${this.baseUrl}/${id}/permissions`, { permissionIds });
  }
}

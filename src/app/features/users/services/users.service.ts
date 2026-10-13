import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';

/* ═══════════════════════════════ INTERFACES ════════════════════════════════ */

export interface User {
  id: string;
  name: string;
  email: string;
  googleSub: string;
  authProvider: 'GOOGLE';
  avatarUrl: string | null;
  avatarS3Bucket?: string | null;
  avatarS3Key?: string | null;
  avatarMimeType?: string | null;
  avatarFileSize?: number | null;
  roleId: number;
  areaId: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserDto {
  name: string;
  email: string;
  googleSub: string;
  roleId: number;
  areaId?: string | null;
  avatarUrl?: string | null;
}

export interface UpdateUserDto {
  name?: string;
  email?: string;
  roleId?: number;
  areaId?: string | null;
  avatarUrl?: string | null;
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

export interface ListUsersParams {
  page?: number;
  limit?: number;
  q?: string;
  sortBy?: string;
  order?: 'ASC' | 'DESC';
  isActive?: boolean;
  areaId?: string;
}

/* ═══════════════════════════════ SERVICIO ══════════════════════════════════ */

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly http = inject(HttpClient);

  /** Base del microservicio de usuarios (puerto 3005) */
  private readonly baseUrl = `${environment.apis.users}/admin/users`;

  /* ─────────────────────── CRUD ─────────────────────── */

  /** GET /admin/users?page=1&limit=20 — listado paginado con filtros */
  findAll(params: ListUsersParams = {}): Observable<PaginatedResponse<User>> {
    let httpParams = new HttpParams()
      .set('page', params.page ?? 1)
      .set('limit', params.limit ?? 20);

    if (params.q) httpParams = httpParams.set('q', params.q);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.order) httpParams = httpParams.set('order', params.order);
    if (params.isActive !== undefined) httpParams = httpParams.set('isActive', params.isActive);
    if (params.areaId) httpParams = httpParams.set('areaId', params.areaId);

    return this.http.get<PaginatedResponse<User>>(this.baseUrl, { params: httpParams });
  }

  /** GET /admin/users/:id */
  findById(id: string): Observable<User> {
    return this.http.get<User>(`${this.baseUrl}/${id}`);
  }

  /** POST /admin/users */
  create(dto: CreateUserDto): Observable<User> {
    return this.http.post<User>(this.baseUrl, dto);
  }

  /** PATCH /admin/users/:id */
  update(id: string, dto: UpdateUserDto): Observable<User> {
    return this.http.patch<User>(`${this.baseUrl}/${id}`, dto);
  }

  /** DELETE /admin/users/:id */
  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  /* ─────────────────────── ACTIVATE / DEACTIVATE ─────────────────────── */

  /** PATCH /admin/users/:id/activate */
  activate(id: string): Observable<User> {
    return this.http.patch<User>(`${this.baseUrl}/${id}/activate`, {});
  }

  /** PATCH /admin/users/:id/deactivate */
  deactivate(id: string): Observable<User> {
    return this.http.patch<User>(`${this.baseUrl}/${id}/deactivate`, {});
  }

  /** Helper para toggle — activa o desactiva según el estado actual */
  toggle(id: string, currentlyActive: boolean): Observable<User> {
    return currentlyActive ? this.deactivate(id) : this.activate(id);
  }

  /* ─────────────────────── AREA ADMIN CRUD ─────────────────────── */

  private areaAdminUrl(area: string): string {
    return `${environment.apis.users}/area-admin/areas/${encodeURIComponent(area)}/users`;
  }

  /** GET /area-admin/areas/:area/users */
  findAllByArea(area: string, params: ListUsersParams = {}): Observable<PaginatedResponse<User>> {
    let httpParams = new HttpParams()
      .set('page', params.page ?? 1)
      .set('limit', params.limit ?? 20);

    if (params.q) httpParams = httpParams.set('q', params.q);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.order) httpParams = httpParams.set('order', params.order);
    if (params.isActive !== undefined) httpParams = httpParams.set('isActive', params.isActive);

    return this.http.get<PaginatedResponse<User>>(this.areaAdminUrl(area), { params: httpParams });
  }

  /** GET /area-admin/areas/:area/users/:id */
  findByIdByArea(area: string, id: string): Observable<User> {
    return this.http.get<User>(`${this.areaAdminUrl(area)}/${id}`);
  }

  /** POST /area-admin/areas/:area/users */
  createByArea(area: string, dto: CreateUserDto): Observable<User> {
    return this.http.post<User>(this.areaAdminUrl(area), dto);
  }

  /** PATCH /area-admin/areas/:area/users/:id */
  updateByArea(area: string, id: string, dto: UpdateUserDto): Observable<User> {
    return this.http.patch<User>(`${this.areaAdminUrl(area)}/${id}`, dto);
  }

  /** DELETE /area-admin/areas/:area/users/:id */
  removeByArea(area: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.areaAdminUrl(area)}/${id}`);
  }

  /** PATCH /area-admin/areas/:area/users/:id/activate */
  activateByArea(area: string, id: string): Observable<User> {
    return this.http.patch<User>(`${this.areaAdminUrl(area)}/${id}/activate`, {});
  }

  /** PATCH /area-admin/areas/:area/users/:id/deactivate */
  deactivateByArea(area: string, id: string): Observable<User> {
    return this.http.patch<User>(`${this.areaAdminUrl(area)}/${id}/deactivate`, {});
  }

  /** Toggle para usuario de área */
  toggleByArea(area: string, id: string, currentlyActive: boolean): Observable<User> {
    return currentlyActive ? this.deactivateByArea(area, id) : this.activateByArea(area, id);
  }

  /* ─────────────────────── IMAGEN / AVATAR (IMAGES.md) ─────────────────────── */

  /**
   * PUT /admin/users/:id/avatar — sube o reemplaza avatar (superadmin).
   * Usa multipart/form-data con el campo 'file'.
   */
  uploadAvatar(id: string, file: File): Observable<User> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.put<User>(`${this.baseUrl}/${id}/avatar`, formData);
  }

  /**
   * PUT /area-admin/areas/:area/users/:id/avatar — sube avatar de usuario de área.
   * Usa multipart/form-data con el campo 'file'.
   */
  uploadAvatarByArea(area: string, id: string, file: File): Observable<User> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.put<User>(`${this.areaAdminUrl(area)}/${id}/avatar`, formData);
  }

  /**
   * PUT /users/me/avatar — sube o reemplaza el propio avatar.
   * Disponible para cualquier usuario autenticado.
   */
  uploadMyAvatar(file: File): Observable<User> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.put<User>(`${environment.apis.users}/users/me/avatar`, formData);
  }

  private normalizeMediaUrl(url?: string): string | undefined {
    if (!url) return url;
    return url.replace('//s3:9000', '//127.0.0.1:9000').replace('//localhost:9000', '//127.0.0.1:9000');
  }

  /**
   * GET /admin/users/:id/avatar (o /area-admin/areas/:area/users/:id/avatar) — obtiene URL firmada
   */
  getAvatar(id: string, area?: string): Observable<{ url: string; expiresIn: number; [key: string]: any }> {
    const endpoint = area
      ? `${this.areaAdminUrl(area)}/${id}/avatar`
      : `${this.baseUrl}/${id}/avatar`;
    return this.http.get<any>(endpoint).pipe(
      map((res) => {
        if (res?.url) res.url = this.normalizeMediaUrl(res.url);
        return res;
      })
    );
  }

  /**
   * DELETE /admin/users/:id/avatar (o /area-admin/areas/:area/users/:id/avatar) — elimina el avatar
   */
  deleteAvatar(id: string, area?: string): Observable<void> {
    const endpoint = area
      ? `${this.areaAdminUrl(area)}/${id}/avatar`
      : `${this.baseUrl}/${id}/avatar`;
    return this.http.delete<void>(endpoint);
  }

  /**
   * GET /users/me/avatar — obtiene la URL firmada del propio avatar
   */
  getMyAvatar(): Observable<{ url: string; expiresIn: number; [key: string]: any }> {
    return this.http.get<any>(`${environment.apis.users}/users/me/avatar`).pipe(
      map((res) => {
        if (res?.url) res.url = this.normalizeMediaUrl(res.url);
        return res;
      })
    );
  }

  /**
   * DELETE /users/me/avatar — elimina el propio avatar
   */
  deleteMyAvatar(): Observable<void> {
    return this.http.delete<void>(`${environment.apis.users}/users/me/avatar`);
  }
}

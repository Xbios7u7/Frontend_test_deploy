import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

/* ═══════════════════════════════ INTERFACES ════════════════════════════════ */

export interface AuditLog {
  id: string;           // UUID
  userId: string | null;
  action: string;       // e.g. 'user.created'
  entity: string;       // e.g. 'users'
  entityId: string | null;
  areaId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface CreateAuditLogDto {
  action: string;
  entity: string;
  entityId?: string | null;
  areaId?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface UpdateAuditLogDto {
  action?: string;
  entity?: string;
  entityId?: string | null;
  areaId?: string | null;
  metadata?: Record<string, unknown> | null;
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

export interface ListAuditLogsParams {
  page?: number;
  limit?: number;
  q?: string;
  action?: string;
  entity?: string;
  userId?: string;
  areaId?: string;
  sortBy?: string;
  order?: 'ASC' | 'DESC';
}

/* ═══════════════════════════════ SERVICIO ══════════════════════════════════ */

@Injectable({ providedIn: 'root' })
export class AuditService {
  private readonly http = inject(HttpClient);

  /** Base del microservicio de auditoría (puerto 3006) */
  private readonly baseUrl = `${environment.apis.audit}/admin/audit`;

  /* ─────────────────────── LECTURA ─────────────────────── */

  /** GET /admin/audit — listado paginado con filtros */
  findAll(params: ListAuditLogsParams = {}): Observable<PaginatedResponse<AuditLog>> {
    let httpParams = new HttpParams()
      .set('page', params.page ?? 1)
      .set('limit', params.limit ?? 20);

    if (params.q) httpParams = httpParams.set('q', params.q);
    if (params.action) httpParams = httpParams.set('action', params.action);
    if (params.entity) httpParams = httpParams.set('entity', params.entity);
    if (params.userId) httpParams = httpParams.set('userId', params.userId);
    if (params.areaId) httpParams = httpParams.set('areaId', params.areaId);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.order) httpParams = httpParams.set('order', params.order);

    return this.http.get<PaginatedResponse<AuditLog>>(this.baseUrl, { params: httpParams });
  }

  /** GET /admin/audit/:id */
  findById(id: string): Observable<AuditLog> {
    return this.http.get<AuditLog>(`${this.baseUrl}/${id}`);
  }

  /** GET /admin/audit/by-action/:action */
  findByAction(action: string, params: ListAuditLogsParams = {}): Observable<PaginatedResponse<AuditLog>> {
    let httpParams = new HttpParams()
      .set('page', params.page ?? 1)
      .set('limit', params.limit ?? 20);

    return this.http.get<PaginatedResponse<AuditLog>>(
      `${this.baseUrl}/by-action/${action}`,
      { params: httpParams }
    );
  }

  /* ─────────────────────── ESCRITURA (solo superadmin) ─────────────────────── */

  /** POST /admin/audit — crear entrada manual de auditoría */
  create(dto: CreateAuditLogDto): Observable<AuditLog> {
    return this.http.post<AuditLog>(this.baseUrl, dto);
  }

  /** PATCH /admin/audit/:id — editar metadata de un registro */
  update(id: string, dto: UpdateAuditLogDto): Observable<AuditLog> {
    return this.http.patch<AuditLog>(`${this.baseUrl}/${id}`, dto);
  }

  /** DELETE /admin/audit/:id */
  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  /* ─────────────────────── AREA ADMIN (AREA-ADMIN.md) ─────────────────────── */

  private areaAdminUrl(area: string): string {
    return `${environment.apis.audit}/area-admin/areas/${encodeURIComponent(area)}/audit`;
  }

  /** GET /area-admin/areas/:area/audit */
  findAllByArea(area: string, params: ListAuditLogsParams = {}): Observable<PaginatedResponse<AuditLog>> {
    let httpParams = new HttpParams()
      .set('page', params.page ?? 1)
      .set('limit', params.limit ?? 20);

    if (params.q) httpParams = httpParams.set('q', params.q);
    if (params.action) httpParams = httpParams.set('action', params.action);
    if (params.entity) httpParams = httpParams.set('entity', params.entity);
    if (params.userId) httpParams = httpParams.set('userId', params.userId);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.order) httpParams = httpParams.set('order', params.order);

    return this.http.get<PaginatedResponse<AuditLog>>(this.areaAdminUrl(area), { params: httpParams });
  }

  /** GET /area-admin/areas/:area/audit/:id */
  findByIdByArea(area: string, id: string): Observable<AuditLog> {
    return this.http.get<AuditLog>(`${this.areaAdminUrl(area)}/${id}`);
  }

  /** GET /area-admin/areas/:area/audit/by-action/:action */
  findByActionByArea(area: string, action: string, params: ListAuditLogsParams = {}): Observable<PaginatedResponse<AuditLog>> {
    let httpParams = new HttpParams()
      .set('page', params.page ?? 1)
      .set('limit', params.limit ?? 20);

    return this.http.get<PaginatedResponse<AuditLog>>(
      `${this.areaAdminUrl(area)}/by-action/${action}`,
      { params: httpParams }
    );
  }

  /** POST /area-admin/areas/:area/audit — crear entrada manual de auditoría del área */
  createByArea(area: string, dto: CreateAuditLogDto): Observable<AuditLog> {
    return this.http.post<AuditLog>(this.areaAdminUrl(area), dto);
  }

  /** PATCH /area-admin/areas/:area/audit/:id — editar metadata de un registro del área */
  updateByArea(area: string, id: string, dto: UpdateAuditLogDto): Observable<AuditLog> {
    return this.http.patch<AuditLog>(`${this.areaAdminUrl(area)}/${id}`, dto);
  }

  /** DELETE /area-admin/areas/:area/audit/:id */
  removeByArea(area: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.areaAdminUrl(area)}/${id}`);
  }
}

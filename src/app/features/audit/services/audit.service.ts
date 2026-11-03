import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

/* ═══════════════════════════════ INTERFACES ════════════════════════════════ */

export interface AuditLog {
  id: string;           // UUID
  userId: string | null;
  action: string;       // e.g. 'data.created', 'http.completed', 'auth.login.succeeded'
  entity: string;       // e.g. 'resources', 'users', 'http'
  entityId: string | null;
  areaId: string | null;
  ipAddress?: string | null;
  metadata: Record<string, any> | null;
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
  entityId?: string;
  userId?: string;
  areaId?: string;
  createdFrom?: string;
  createdTo?: string;
  sortBy?: string;
  order?: 'asc' | 'desc' | 'ASC' | 'DESC';
}

export type AuditOperationType = 'ADD' | 'PUT' | 'DELETE' | 'GET' | 'AUTH' | 'OTHER';

export interface AuditOperationInfo {
  type: AuditOperationType;
  verb: string;
  label: string;
  cssClass: string;
  icon: string;
}

export interface AuditModuleInfo {
  key: string;
  label: string;
  rawEntity: string;
  source: string | null;
  icon: string;
}

const MODULE_MAP: Record<string, { label: string; icon: string }> = {
  resources: { label: 'Recursos', icon: 'inventory_2' },
  users: { label: 'Usuarios', icon: 'people' },
  areas: { label: 'Áreas', icon: 'business' },
  roles: { label: 'Roles', icon: 'admin_panel_settings' },
  permissions: { label: 'Permisos', icon: 'lock' },
  role_permissions: { label: 'Permisos de Rol', icon: 'vpn_key' },
  user_sessions: { label: 'Sesiones / Auth', icon: 'login' },
  refresh_tokens: { label: 'Tokens / Auth', icon: 'key' },
  auth: { label: 'Autenticación', icon: 'verified_user' },
  audit_logs: { label: 'Auditoría', icon: 'history' },
  audit: { label: 'Auditoría', icon: 'history' },
  http: { label: 'Tráfico HTTP', icon: 'http' },
};

export function resolveOperationInfo(log: AuditLog): AuditOperationInfo {
  const action = (log.action || '').toLowerCase();
  const method = typeof log.metadata?.['method'] === 'string'
    ? (log.metadata['method'] as string).toUpperCase()
    : '';

  if (
    action === 'data.created' ||
    action.endsWith('.created') ||
    action.endsWith('.registered') ||
    method === 'POST'
  ) {
    return {
      type: 'ADD',
      verb: method === 'POST' ? 'POST (ADD)' : 'ADD / CREATE',
      label: 'Creación / Agregar',
      cssClass: 'op-badge--add',
      icon: 'add_circle',
    };
  }

  if (
    action === 'data.updated' ||
    action.endsWith('.updated') ||
    action.endsWith('.uploaded') ||
    method === 'PUT' ||
    method === 'PATCH'
  ) {
    return {
      type: 'PUT',
      verb: method ? `${method} (UPDATE)` : 'PUT / UPDATE',
      label: 'Actualización / Edición',
      cssClass: 'op-badge--put',
      icon: 'edit',
    };
  }

  if (
    action === 'data.deleted' ||
    action.endsWith('.deleted') ||
    action.endsWith('.revoked') ||
    method === 'DELETE'
  ) {
    return {
      type: 'DELETE',
      verb: 'DELETE',
      label: 'Eliminación',
      cssClass: 'op-badge--delete',
      icon: 'delete',
    };
  }

  if (action.startsWith('auth.')) {
    return {
      type: 'AUTH',
      verb: 'AUTH',
      label: 'Autenticación / Sesión',
      cssClass: 'op-badge--auth',
      icon: 'verified_user',
    };
  }

  if (method === 'GET') {
    return {
      type: 'GET',
      verb: 'GET',
      label: 'Consulta / Lectura',
      cssClass: 'op-badge--get',
      icon: 'visibility',
    };
  }

  return {
    type: 'OTHER',
    verb: method || 'SISTEMA',
    label: 'Evento de Sistema',
    cssClass: 'op-badge--other',
    icon: 'bolt',
  };
}

export function resolveTargetModule(log: AuditLog): AuditModuleInfo {
  const entity = (log.entity || '').toLowerCase();
  const source = typeof log.metadata?.['source'] === 'string' ? (log.metadata['source'] as string) : null;
  const route = typeof log.metadata?.['route'] === 'string' ? (log.metadata['route'] as string).toLowerCase() : '';

  if (entity && entity !== 'http' && MODULE_MAP[entity]) {
    return {
      key: entity === 'audit' ? 'audit_logs' : entity,
      label: MODULE_MAP[entity].label,
      rawEntity: log.entity,
      source,
      icon: MODULE_MAP[entity].icon,
    };
  }

  // Inferir módulo real cuando entity === 'http' a partir de route o source
  const hint = `${route} ${source ?? ''}`.toLowerCase();
  if (hint.includes('resource')) {
    return { key: 'resources', label: 'Recursos', rawEntity: log.entity, source, icon: 'inventory_2' };
  }
  if (hint.includes('user')) {
    return { key: 'users', label: 'Usuarios', rawEntity: log.entity, source, icon: 'people' };
  }
  if (hint.includes('area') && !hint.includes('area-admin') && !hint.includes('area-user')) {
    return { key: 'areas', label: 'Áreas', rawEntity: log.entity, source, icon: 'business' };
  }
  if (source === 'areas-service' || route.includes('/areas')) {
    return { key: 'areas', label: 'Áreas', rawEntity: log.entity, source, icon: 'business' };
  }
  if (hint.includes('permission')) {
    return { key: 'permissions', label: 'Permisos', rawEntity: log.entity, source, icon: 'lock' };
  }
  if (hint.includes('role')) {
    return { key: 'roles', label: 'Roles', rawEntity: log.entity, source, icon: 'admin_panel_settings' };
  }
  if (hint.includes('audit')) {
    return { key: 'audit_logs', label: 'Auditoría', rawEntity: log.entity, source, icon: 'history' };
  }
  if (hint.includes('auth')) {
    return { key: 'user_sessions', label: 'Autenticación', rawEntity: log.entity, source, icon: 'login' };
  }

  return {
    key: entity || 'http',
    label: MODULE_MAP[entity]?.label || log.entity || 'Sistema',
    rawEntity: log.entity || '—',
    source,
    icon: MODULE_MAP[entity]?.icon || 'dns',
  };
}

export function describeAuditEvent(log: AuditLog): string {
  const action = log.action || '';
  const mod = resolveTargetModule(log);
  const meta = log.metadata || {};
  const method = typeof meta['method'] === 'string' ? meta['method'].toUpperCase() : '';
  const route = typeof meta['route'] === 'string' ? meta['route'] : '';
  const statusCode = typeof meta['statusCode'] === 'number' ? meta['statusCode'] : null;
  const durationMs = typeof meta['durationMs'] === 'number' ? meta['durationMs'] : null;
  const changedFields = Array.isArray(meta['changedFields'])
    ? (meta['changedFields'] as string[]).filter((f) => f !== 'updated_at' && f !== 'created_at')
    : [];

  // Eventos de base de datos (data.*)
  if (action === 'data.created') {
    return `Se agregó un nuevo registro en ${mod.label}`;
  }
  if (action === 'data.updated') {
    if (changedFields.includes('avatar_s3_key')) {
      return `Se actualizó el avatar de usuario en ${mod.label}`;
    }
    if (changedFields.includes('s3_key') || changedFields.includes('original_file_name')) {
      return `Se subió o actualizó el archivo de un recurso en S3`;
    }
    if (changedFields.includes('image_s3_key')) {
      return `Se subió o actualizó la portada de un recurso en S3`;
    }
    if (changedFields.includes('is_active') && changedFields.length === 1) {
      return `Cambio de estado activo/inactivo en ${mod.label}`;
    }
    if (changedFields.length > 0) {
      return `Se modificó ${mod.label} (campos: ${changedFields.join(', ')})`;
    }
    return `Se actualizó un registro en ${mod.label}`;
  }
  if (action === 'data.deleted') {
    return `Se eliminó un registro en ${mod.label}`;
  }

  // Eventos HTTP (http.*)
  if (action.startsWith('http.')) {
    const statusText = statusCode ? ` · HTTP ${statusCode}` : '';
    const durationText = durationMs !== null ? ` (${durationMs} ms)` : '';
    if (action === 'http.aborted') {
      return `Conexión interrumpida en ${method || 'HTTP'} ${route || mod.label}`;
    }
    if (route.endsWith('/file') && method === 'PUT') {
      return `Subida de archivo a S3 (${method} ${route})${statusText}${durationText}`;
    }
    if (route.endsWith('/image') && method === 'PUT') {
      return `Subida de portada a S3 (${method} ${route})${statusText}${durationText}`;
    }
    if (route.endsWith('/avatar') && method === 'PUT') {
      return `Subida de avatar a S3 (${method} ${route})${statusText}${durationText}`;
    }
    if (route.endsWith('/activate') && method === 'PATCH') {
      return `Activación de registro en ${mod.label} (${route})${statusText}`;
    }
    if (route.endsWith('/deactivate') && method === 'PATCH') {
      return `Desactivación de registro en ${mod.label} (${route})${statusText}`;
    }
    if (method === 'POST') {
      return `Creación / Envío en ${mod.label}: POST ${route}${statusText}${durationText}`;
    }
    if (method === 'PUT' || method === 'PATCH') {
      return `Actualización en ${mod.label}: ${method} ${route}${statusText}${durationText}`;
    }
    if (method === 'DELETE') {
      return `Eliminación en ${mod.label}: DELETE ${route}${statusText}${durationText}`;
    }
    if (method === 'GET') {
      return `Consulta en ${mod.label}: GET ${route}${statusText}${durationText}`;
    }
    return `Petición HTTP en ${mod.label}${route ? `: ${route}` : ''}${statusText}${durationText}`;
  }

  // Eventos de autenticación (auth.*)
  const authDescriptions: Record<string, string> = {
    'auth.login.succeeded': 'Inicio de sesión exitoso',
    'auth.login': 'Inicio de sesión de usuario',
    'auth.login.failed': `Intento de inicio de sesión fallido${meta['reason'] ? ` (${meta['reason']})` : ''}`,
    'auth.user.registered': 'Nuevo usuario registrado con Google OAuth',
    'auth.logout': 'Cierre de sesión del usuario',
    'auth.logout_all': 'Cierre forzado de todas las sesiones del usuario',
    'auth.session.revoked': 'Sesión revocada por seguridad o administración',
    'auth.token.refreshed': 'Token de sesión renovado automáticamente',
    'auth.refresh.failed': 'Fallo al renovar token de sesión',
    'auth.refresh.reuse_detected': 'Alerta: detección de reúso de refresh token',
    'rpc.completed': `Comando RPC ejecutado en ${mod.label}${route ? ` (${route})` : ''}`,
  };

  if (authDescriptions[action]) {
    return authDescriptions[action];
  }

  return `Evento ${action} sobre ${mod.label}`;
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
    if (params.entityId) httpParams = httpParams.set('entityId', params.entityId);
    if (params.userId) httpParams = httpParams.set('userId', params.userId);
    if (params.areaId) httpParams = httpParams.set('areaId', params.areaId);
    if (params.createdFrom) httpParams = httpParams.set('createdFrom', params.createdFrom);
    if (params.createdTo) httpParams = httpParams.set('createdTo', params.createdTo);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.order) httpParams = httpParams.set('order', params.order.toLowerCase());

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
    if (params.entityId) httpParams = httpParams.set('entityId', params.entityId);
    if (params.userId) httpParams = httpParams.set('userId', params.userId);
    if (params.createdFrom) httpParams = httpParams.set('createdFrom', params.createdFrom);
    if (params.createdTo) httpParams = httpParams.set('createdTo', params.createdTo);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.order) httpParams = httpParams.set('order', params.order.toLowerCase());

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

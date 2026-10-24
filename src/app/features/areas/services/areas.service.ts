import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { cacheAreas } from '../../../../app/core/utils/area-map.util';

/* ═══════════════════════════════ INTERFACES ════════════════════════════════ */

export interface Area {
  id: string;    // UUID
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAreaDto {
  name: string;
  description?: string | null;
}

export interface UpdateAreaDto {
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

export interface ListAreasParams {
  page?: number;
  limit?: number;
  q?: string;
  sortBy?: string;
  order?: 'ASC' | 'DESC';
  isActive?: boolean;
}

/* ═══════════════════════════════ SERVICIO ══════════════════════════════════ */

@Injectable({ providedIn: 'root' })
export class AreasService {
  private readonly http = inject(HttpClient);

  /** Base del microservicio de áreas (puerto 3004) */
  private readonly baseUrl = `${environment.apis.areas}/admin/areas`;

  /* ─────────────────────── CRUD ─────────────────────── */

  /** GET /admin/areas?page=1&limit=20 */
  findAll(params: ListAreasParams = {}): Observable<PaginatedResponse<Area>> {
    let httpParams = new HttpParams()
      .set('page', params.page ?? 1)
      .set('limit', params.limit ?? 20);

    if (params.q) httpParams = httpParams.set('q', params.q);
    if (params.sortBy) httpParams = httpParams.set('sortBy', params.sortBy);
    if (params.order) httpParams = httpParams.set('order', params.order);
    if (params.isActive !== undefined) httpParams = httpParams.set('isActive', params.isActive);

    return this.http.get<PaginatedResponse<Area>>(this.baseUrl, { params: httpParams }).pipe(
      tap((res) => {
        if (res?.data) cacheAreas(res.data);
      })
    );
  }

  /** GET /admin/areas/:id */
  findById(id: string): Observable<Area> {
    return this.http.get<Area>(`${this.baseUrl}/${id}`);
  }

  /** POST /admin/areas */
  create(dto: CreateAreaDto): Observable<Area> {
    return this.http.post<Area>(this.baseUrl, dto).pipe(
      tap((area) => {
        if (area) cacheAreas([area]);
      })
    );
  }

  /** PATCH /admin/areas/:id */
  update(id: string, dto: UpdateAreaDto): Observable<Area> {
    return this.http.patch<Area>(`${this.baseUrl}/${id}`, dto).pipe(
      tap((area) => {
        if (area) cacheAreas([area]);
      })
    );
  }

  /** DELETE /admin/areas/:id */
  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  /* ─────────────────────── ACTIVATE / DEACTIVATE ─────────────────────── */

  /** PATCH /admin/areas/:id/activate */
  activate(id: string): Observable<Area> {
    return this.http.patch<Area>(`${this.baseUrl}/${id}/activate`, {});
  }

  /** PATCH /admin/areas/:id/deactivate */
  deactivate(id: string): Observable<Area> {
    return this.http.patch<Area>(`${this.baseUrl}/${id}/deactivate`, {});
  }

  /** Helper toggle */
  toggle(id: string, currentlyActive: boolean): Observable<Area> {
    return currentlyActive ? this.deactivate(id) : this.activate(id);
  }
}

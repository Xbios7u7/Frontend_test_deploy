import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil, firstValueFrom } from 'rxjs';

import {
  AuditService,
  AuditLog,
  AuditOperationType,
  AuditOperationInfo,
  AuditModuleInfo,
  resolveOperationInfo,
  resolveTargetModule,
  describeAuditEvent,
} from '../services/audit.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AuthService } from '../../../core/auth';

@Component({
  selector: 'app-audit-list',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, PageHeaderComponent],
  templateUrl: './audit-list.component.html',
  styleUrl: './audit-list.component.css',
})
export default class AuditListComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  allLogs: AuditLog[] = [];
  auditLogs: AuditLog[] = [];
  isLoading = false;
  isExporting = false;
  isBulkDeleting = false;
  bulkDeleteProgress = '';
  private cancelBulkDeleteFlag = false;
  isDeleting: Record<string, boolean> = {};
  alert: { type: 'success' | 'error'; message: string } | null = null;

  /* ─── paginación ─── */
  page = 1;
  limit = 20;
  total = 0;
  totalPages = 0;

  /* ─── filtros ─── */
  searchTerm = '';
  operationFilter: '' | AuditOperationType = '';
  moduleFilter = '';
  actionFilter = '';
  dateFrom = '';
  dateTo = '';
  timeFrom = '';
  timeTo = '';
  orderFilter: 'desc' | 'asc' = 'desc';

  /* ─── contexto por rol ─── */
  isAreaScoped = false;
  pageTitle = 'Auditoría';
  pageSubtitle = 'Registro y trazabilidad de actividades del sistema';

  private searchInput$ = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(
    private auditService: AuditService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.detectScope();
    this.loadData();

    this.searchInput$
      .pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe((q) => {
        this.searchTerm = q;
        this.page = 1;
        this.loadData();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private detectScope(): void {
    const data = this.route.snapshot.data;
    const url = this.router.url;

    if (data['areaScoped'] || url.startsWith('/mi-area')) {
      this.isAreaScoped = true;
      this.pageTitle = 'Auditoría del Área';
      this.pageSubtitle = `Registros de actividad de ${this.authService.profile()?.area?.name ?? 'tu área'}`;
    }
  }

  get hasActiveFilters(): boolean {
    return Boolean(
      this.searchTerm ||
      this.operationFilter ||
      this.moduleFilter ||
      this.actionFilter ||
      this.dateFrom ||
      this.dateTo ||
      this.timeFrom ||
      this.timeTo ||
      this.orderFilter !== 'desc'
    );
  }

  get hasClientRefinement(): boolean {
    return Boolean(
      this.operationFilter ||
      this.moduleFilter ||
      this.timeFrom ||
      this.timeTo ||
      this.searchTerm
    );
  }

  private buildIsoDateBounds(): { createdFrom?: string; createdTo?: string; invalidRange?: boolean } {
    let createdFrom: string | undefined;
    let createdTo: string | undefined;

    const effectiveDateFrom = this.dateFrom || (this.dateTo && (this.timeFrom || this.timeTo) ? this.dateTo : '');
    const effectiveDateTo = this.dateTo || (this.dateFrom && (this.timeFrom || this.timeTo) ? this.dateFrom : '');

    if (effectiveDateFrom) {
      const startTime = this.timeFrom ? `${this.timeFrom}:00.000` : '00:00:00.000';
      const fromDate = new Date(`${effectiveDateFrom}T${startTime}`);
      if (!isNaN(fromDate.getTime())) {
        createdFrom = fromDate.toISOString();
      }
    }

    if (effectiveDateTo) {
      const endTime = this.timeTo ? `${this.timeTo}:59.999` : '23:59:59.999';
      const toDate = new Date(`${effectiveDateTo}T${endTime}`);
      if (!isNaN(toDate.getTime())) {
        createdTo = toDate.toISOString();
      }
    }

    if (createdFrom && createdTo && new Date(createdFrom) > new Date(createdTo)) {
      return { invalidRange: true };
    }

    return { createdFrom, createdTo };
  }

  loadData(): void {
    const bounds = this.buildIsoDateBounds();
    if (bounds.invalidRange) {
      this.showAlert('error', 'La fecha/hora de inicio no puede ser mayor que la fecha/hora de fin.');
      return;
    }

    this.isLoading = true;
    const useClientFilter = this.hasClientRefinement;

    if (useClientFilter) {
      this.fetchAllMatchingLogs(5)
        .then((filtered) => {
          this.allLogs = filtered;
          this.total = filtered.length;
          this.totalPages = Math.max(1, Math.ceil(this.total / this.limit));
          if (this.page > this.totalPages) {
            this.page = 1;
          }
          const start = (this.page - 1) * this.limit;
          this.auditLogs = filtered.slice(start, start + this.limit);
          this.isLoading = false;
        })
        .catch(() => {
          this.showAlert('error', 'Error al cargar los registros de auditoría.');
          this.isLoading = false;
        });
      return;
    }

    const params: any = {
      page: this.page,
      limit: this.limit,
      action: this.actionFilter || undefined,
      entity: this.moduleFilter === 'http' ? 'http' : undefined,
      createdFrom: bounds.createdFrom,
      createdTo: bounds.createdTo,
      order: this.orderFilter,
    };

    const handleResponse = (res: { data: AuditLog[]; total: number; totalPages: number }) => {
      this.allLogs = res.data || [];
      this.auditLogs = this.allLogs;
      this.total = res.total;
      this.totalPages = res.totalPages;
      this.isLoading = false;
    };

    if (this.isAreaScoped) {
      const areaId = this.authService.userAreaId();
      if (!areaId) {
        this.showAlert('error', 'No se pudo determinar el área asignada.');
        this.isLoading = false;
        return;
      }
      this.auditService.findAllByArea(areaId, params).subscribe({
        next: handleResponse,
        error: () => {
          this.showAlert('error', 'Error al cargar los registros de auditoría del área.');
          this.isLoading = false;
        },
      });
    } else {
      this.auditService.findAll(params).subscribe({
        next: handleResponse,
        error: () => {
          this.showAlert('error', 'Error al cargar los registros de auditoría.');
          this.isLoading = false;
        },
      });
    }
  }

  private parseMinutes(hhmm: string): number | null {
    if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  }

  private filterLogsArray(logs: AuditLog[]): AuditLog[] {
    const q = this.searchTerm.trim().toLowerCase();
    const minMinutes = this.parseMinutes(this.timeFrom);
    const maxMinutes = this.parseMinutes(this.timeTo);

    return logs.filter((log) => {
      const op = resolveOperationInfo(log);
      const mod = resolveTargetModule(log);

      // 1. Filtro por tipo de operación (ADD, PUT, DELETE, GET, AUTH)
      if (this.operationFilter && op.type !== this.operationFilter) {
        return false;
      }

      // 2. Filtro por módulo / entidad donde ocurrió (resources, users, areas, etc.)
      if (this.moduleFilter) {
        if (this.moduleFilter === 'http') {
          if (log.entity !== 'http') return false;
        } else if (log.entity !== this.moduleFilter && mod.key !== this.moduleFilter) {
          return false;
        }
      }

      // 3. Filtro por franja horaria (ej. entre 15:00 y 16:00)
      if (minMinutes !== null || maxMinutes !== null) {
        const d = new Date(log.createdAt);
        if (!isNaN(d.getTime())) {
          const logMinutes = d.getHours() * 60 + d.getMinutes();
          if (minMinutes !== null && logMinutes < minMinutes) return false;
          if (maxMinutes !== null && logMinutes > maxMinutes) return false;
        }
      }

      // 4. Búsqueda textual enriquecida (acción, entidad, ruta, descripción, IDs)
      if (q) {
        const desc = describeAuditEvent(log).toLowerCase();
        const route = String(log.metadata?.['route'] ?? '').toLowerCase();
        const method = String(log.metadata?.['method'] ?? '').toLowerCase();
        const source = String(log.metadata?.['source'] ?? '').toLowerCase();
        const haystack = `${log.action} ${log.entity} ${log.entityId ?? ''} ${log.userId ?? ''} ${mod.label.toLowerCase()} ${op.verb.toLowerCase()} ${route} ${method} ${source} ${desc}`;
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }

  private applyClientFilters(): void {
    const filtered = this.filterLogsArray(this.allLogs);

    this.total = filtered.length;
    this.totalPages = Math.max(1, Math.ceil(this.total / this.limit));
    if (this.page > this.totalPages) {
      this.page = 1;
    }
    const start = (this.page - 1) * this.limit;
    this.auditLogs = filtered.slice(start, start + this.limit);
  }

  private async fetchAllMatchingLogs(maxPages = 15): Promise<AuditLog[]> {
    const bounds = this.buildIsoDateBounds();
    if (bounds.invalidRange) return [];

    const areaId = this.authService.userAreaId();
    const collected: AuditLog[] = [];
    let currentPage = 1;
    let totalServerPages = 1;

    while (currentPage <= totalServerPages && currentPage <= maxPages) {
      const params: any = {
        page: currentPage,
        limit: 100,
        action: this.actionFilter || undefined,
        entity: this.moduleFilter === 'http' ? 'http' : undefined,
        createdFrom: bounds.createdFrom,
        createdTo: bounds.createdTo,
        order: this.orderFilter,
      };

      const res = this.isAreaScoped && areaId
        ? await firstValueFrom(this.auditService.findAllByArea(areaId, params))
        : await firstValueFrom(this.auditService.findAll(params));

      if (res?.data?.length) {
        collected.push(...res.data);
      }
      totalServerPages = res?.totalPages || 1;
      currentPage++;
    }

    return this.hasClientRefinement ? this.filterLogsArray(collected) : collected;
  }

  async exportToExcel(): Promise<void> {
    if (this.isExporting) return;
    this.isExporting = true;

    try {
      const logs = await this.fetchAllMatchingLogs(20);
      if (logs.length === 0) {
        this.showAlert('error', 'No hay registros de auditoría para exportar con los filtros actuales.');
        this.isExporting = false;
        return;
      }

      const escapeCsv = (val: unknown): string => {
        const str = val === null || val === undefined ? '' : String(val);
        return `"${str.replace(/"/g, '""')}"`;
      };

      const headers = [
        'ID Registro',
        'Fecha',
        'Hora',
        'Tipo Operacion',
        'Modulo',
        'Que Paso (Descripcion)',
        'Evento Tecnico',
        'Tabla / Entidad',
        'Microservicio Origen',
        'Metodo HTTP',
        'Ruta HTTP',
        'Codigo HTTP',
        'Duracion (ms)',
        'Campos Modificados',
        'ID Entidad Afectada',
        'ID Usuario (Actor)',
        'ID Area',
      ];

      const rows = logs.map((log) => {
        const d = new Date(log.createdAt);
        const dateStr = !isNaN(d.getTime())
          ? d.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' })
          : log.createdAt;
        const timeStr = !isNaN(d.getTime())
          ? d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
          : '';
        const op = resolveOperationInfo(log);
        const mod = resolveTargetModule(log);
        const desc = describeAuditEvent(log);
        const meta = log.metadata || {};
        const changed = this.getChangedFields(log).join(', ');

        return [
          log.id,
          dateStr,
          timeStr,
          op.verb,
          mod.label,
          desc,
          log.action,
          log.entity,
          meta['source'] ?? '',
          meta['method'] ?? '',
          meta['route'] ?? '',
          meta['statusCode'] ?? '',
          meta['durationMs'] ?? '',
          changed,
          log.entityId ?? '',
          log.userId ?? 'Sistema',
          log.areaId ?? '',
        ]
          .map(escapeCsv)
          .join(';');
      });

      // UTF-8 BOM + separador ';' para apertura directa en Microsoft Excel en español
      const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(';'), ...rows].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const dateSuffix = this.dateFrom || new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `auditoria_sgar_${dateSuffix}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      this.showAlert('success', `Se exportaron ${logs.length} registros a Excel correctamente.`);
    } catch {
      this.showAlert('error', 'Ocurrió un error al exportar los registros de auditoría.');
    } finally {
      this.isExporting = false;
    }
  }

  cancelBulkDelete(): void {
    this.cancelBulkDeleteFlag = true;
    this.bulkDeleteProgress = 'Deteniendo...';
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async deleteAllMatchingLogs(): Promise<void> {
    if (this.isBulkDeleting) return;
    this.isBulkDeleting = true;
    this.cancelBulkDeleteFlag = false;
    this.bulkDeleteProgress = 'Calculando registros...';

    try {
      // Limitar a 100 registros por operación para no saturar el microservicio ni generar 503
      const logsToDelete = (await this.fetchAllMatchingLogs(1)).slice(0, 100);
      if (logsToDelete.length === 0) {
        this.showAlert('error', 'No hay registros para eliminar.');
        this.isBulkDeleting = false;
        this.bulkDeleteProgress = '';
        return;
      }

      const scopeText = this.hasActiveFilters
        ? `hasta ${logsToDelete.length} registros filtrados`
        : `un lote de ${logsToDelete.length} registros de auditoría`;

      const confirmed = confirm(
        `¿Estás seguro de que deseas eliminar ${scopeText}?\n\nNota: Se eliminan en lotes controlados (máx. 100 por operación) para evitar saturar el servidor.\nRecomendación: Descarga primero el respaldo en Excel.`
      );

      if (!confirmed) {
        this.isBulkDeleting = false;
        this.bulkDeleteProgress = '';
        return;
      }

      const areaId = this.authService.userAreaId();
      let deletedCount = 0;
      let failedCount = 0;
      let consecutiveFailures = 0;
      let abortedByServerError = false;
      const batchSize = 2;

      for (let i = 0; i < logsToDelete.length; i += batchSize) {
        if (this.cancelBulkDeleteFlag) break;

        const batch = logsToDelete.slice(i, i + batchSize);
        this.bulkDeleteProgress = `Eliminando ${Math.min(i + batch.length, logsToDelete.length)} / ${logsToDelete.length}...`;

        const results = await Promise.all(
          batch.map(async (item) => {
            const callDelete = () => {
              const req$ = this.isAreaScoped && areaId
                ? this.auditService.removeByArea(areaId, item.id)
                : this.auditService.remove(item.id);
              return firstValueFrom(req$);
            };

            try {
              await callDelete();
              return true;
            } catch (err: any) {
              // 1 reintento breve si el servidor devolvió 503 o 429
              if (err?.status === 503 || err?.status === 429) {
                await this.delay(700);
                try {
                  await callDelete();
                  return true;
                } catch {
                  return false;
                }
              }
              return false;
            }
          })
        );

        for (const ok of results) {
          if (ok) {
            deletedCount++;
            consecutiveFailures = 0;
          } else {
            failedCount++;
            consecutiveFailures++;
          }
        }

        if (consecutiveFailures >= 4) {
          abortedByServerError = true;
          break;
        }

        if (i + batchSize < logsToDelete.length) {
          await this.delay(150);
        }
      }

      this.page = 1;
      if (abortedByServerError && deletedCount === 0) {
        this.showAlert(
          'error',
          'No se pudo eliminar: el servicio de auditoría respondió 503 (saturado o reiniciando). Intenta de nuevo en unos segundos.'
        );
      } else if (abortedByServerError || failedCount > 0) {
        this.showAlert(
          'error',
          `Se eliminaron ${deletedCount} registros y fallaron ${failedCount} (se detuvo para evitar saturar el servidor).`
        );
      } else if (this.cancelBulkDeleteFlag) {
        this.showAlert('success', `Eliminación detenida. Se eliminaron ${deletedCount} registros.`);
      } else {
        this.showAlert('success', `Se eliminaron ${deletedCount} registros de auditoría correctamente.`);
      }
      this.loadData();
    } catch {
      this.showAlert('error', 'Error durante la eliminación masiva de registros.');
    } finally {
      this.isBulkDeleting = false;
      this.cancelBulkDeleteFlag = false;
      this.bulkDeleteProgress = '';
    }
  }

  onSearch(term: string): void {
    this.searchInput$.next(term);
  }

  onOperationFilterChange(op: string): void {
    this.operationFilter = (op as '' | AuditOperationType) || '';
    this.page = 1;
    this.loadData();
  }

  onModuleFilterChange(mod: string): void {
    this.moduleFilter = mod;
    this.page = 1;
    this.loadData();
  }

  onActionFilterChange(action: string): void {
    this.actionFilter = action;
    this.page = 1;
    this.loadData();
  }

  onDateOrTimeChange(): void {
    this.page = 1;
    this.loadData();
  }

  onOrderChange(order: string): void {
    this.orderFilter = order === 'asc' ? 'asc' : 'desc';
    this.page = 1;
    this.loadData();
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.operationFilter = '';
    this.moduleFilter = '';
    this.actionFilter = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.timeFrom = '';
    this.timeTo = '';
    this.orderFilter = 'desc';
    this.page = 1;
    this.loadData();
  }

  prevPage(): void {
    if (this.page > 1) {
      this.page--;
      if (this.hasClientRefinement) {
        this.applyClientFilters();
      } else {
        this.loadData();
      }
    }
  }

  nextPage(): void {
    if (this.page < this.totalPages) {
      this.page++;
      if (this.hasClientRefinement) {
        this.applyClientFilters();
      } else {
        this.loadData();
      }
    }
  }

  viewDetail(id: string): void {
    if (this.isAreaScoped) {
      this.router.navigate(['/mi-area/audit', id]);
    } else {
      this.router.navigate(['/audit', id]);
    }
  }

  deleteAudit(log: AuditLog): void {
    const confirmMsg = `¿Estás seguro de que deseas eliminar el registro de auditoría "${log.action} - ${log.entity}"?`;
    if (!confirm(confirmMsg)) return;

    this.isDeleting[log.id] = true;
    const areaId = this.authService.userAreaId();
    const action$ = this.isAreaScoped && areaId
      ? this.auditService.removeByArea(areaId, log.id)
      : this.auditService.remove(log.id);

    action$.subscribe({
      next: () => {
        this.allLogs = this.allLogs.filter((item) => item.id !== log.id);
        this.auditLogs = this.auditLogs.filter((item) => item.id !== log.id);
        this.total = Math.max(0, this.total - 1);
        delete this.isDeleting[log.id];
        this.showAlert('success', 'Registro de auditoría eliminado correctamente.');
      },
      error: () => {
        delete this.isDeleting[log.id];
        this.showAlert('error', 'No se pudo eliminar el registro de auditoría.');
      },
    });
  }

  trackById(_index: number, item: AuditLog): string {
    return item.id;
  }

  getOperation(log: AuditLog): AuditOperationInfo {
    return resolveOperationInfo(log);
  }

  getModule(log: AuditLog): AuditModuleInfo {
    return resolveTargetModule(log);
  }

  getDescription(log: AuditLog): string {
    return describeAuditEvent(log);
  }

  getHttpMeta(log: AuditLog): { method?: string; route?: string; statusCode?: number; durationMs?: number } | null {
    const m = log.metadata;
    if (!m || (!m['method'] && !m['route'] && !m['statusCode'])) return null;
    return {
      method: typeof m['method'] === 'string' ? m['method'] : undefined,
      route: typeof m['route'] === 'string' ? m['route'] : undefined,
      statusCode: typeof m['statusCode'] === 'number' ? m['statusCode'] : undefined,
      durationMs: typeof m['durationMs'] === 'number' ? m['durationMs'] : undefined,
    };
  }

  getChangedFields(log: AuditLog): string[] {
    const fields = log.metadata?.['changedFields'];
    if (!Array.isArray(fields)) return [];
    return fields.filter((f): f is string => typeof f === 'string' && f !== 'updated_at' && f !== 'created_at');
  }

  private showAlert(type: 'success' | 'error', message: string): void {
    this.alert = { type, message };
    setTimeout(() => {
      this.alert = null;
    }, 4000);
  }
}

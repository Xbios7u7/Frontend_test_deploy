import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';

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

    const params: any = {
      page: useClientFilter ? 1 : this.page,
      limit: useClientFilter ? 100 : this.limit,
      action: this.actionFilter || undefined,
      entity: this.moduleFilter === 'http' ? 'http' : undefined,
      createdFrom: bounds.createdFrom,
      createdTo: bounds.createdTo,
      order: this.orderFilter,
    };

    const handleResponse = (res: { data: AuditLog[]; total: number; totalPages: number }) => {
      this.allLogs = res.data || [];
      if (useClientFilter) {
        this.applyClientFilters();
      } else {
        this.auditLogs = this.allLogs;
        this.total = res.total;
        this.totalPages = res.totalPages;
      }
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

  private applyClientFilters(): void {
    const q = this.searchTerm.trim().toLowerCase();
    const minMinutes = this.parseMinutes(this.timeFrom);
    const maxMinutes = this.parseMinutes(this.timeTo);

    const filtered = this.allLogs.filter((log) => {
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

    this.total = filtered.length;
    this.totalPages = Math.max(1, Math.ceil(this.total / this.limit));
    if (this.page > this.totalPages) {
      this.page = 1;
    }
    const start = (this.page - 1) * this.limit;
    this.auditLogs = filtered.slice(start, start + this.limit);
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

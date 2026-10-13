import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';

import { AuditService, AuditLog } from '../services/audit.service';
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
  actionFilter = '';
  entityFilter = '';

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

  loadData(): void {
    this.isLoading = true;

    const params: any = {
      page: this.page,
      limit: this.limit,
      q: this.searchTerm || undefined,
      action: this.actionFilter || undefined,
      entity: this.entityFilter || undefined,
    };

    if (this.isAreaScoped) {
      const areaId = this.authService.userAreaId();
      if (!areaId) {
        this.showAlert('error', 'No se pudo determinar el área asignada.');
        this.isLoading = false;
        return;
      }
      this.auditService.findAllByArea(areaId, params).subscribe({
        next: (res) => {
          this.auditLogs = res.data;
          this.total = res.total;
          this.totalPages = res.totalPages;
          this.isLoading = false;
        },
        error: () => {
          this.showAlert('error', 'Error al cargar los registros de auditoría del área.');
          this.isLoading = false;
        },
      });
    } else {
      this.auditService.findAll(params).subscribe({
        next: (res) => {
          this.auditLogs = res.data;
          this.total = res.total;
          this.totalPages = res.totalPages;
          this.isLoading = false;
        },
        error: () => {
          this.showAlert('error', 'Error al cargar los registros de auditoría.');
          this.isLoading = false;
        },
      });
    }
  }

  onSearch(term: string): void {
    this.searchInput$.next(term);
  }

  onActionFilterChange(action: string): void {
    this.actionFilter = action;
    this.page = 1;
    this.loadData();
  }

  onEntityFilterChange(entity: string): void {
    this.entityFilter = entity;
    this.page = 1;
    this.loadData();
  }

  prevPage(): void {
    if (this.page > 1) {
      this.page--;
      this.loadData();
    }
  }

  nextPage(): void {
    if (this.page < this.totalPages) {
      this.page++;
      this.loadData();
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

  formatAction(action: string): string {
    return action || '—';
  }

  private showAlert(type: 'success' | 'error', message: string): void {
    this.alert = { type, message };
    setTimeout(() => {
      this.alert = null;
    }, 4000);
  }
}

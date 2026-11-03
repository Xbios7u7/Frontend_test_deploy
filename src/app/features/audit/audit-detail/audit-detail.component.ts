import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';

import {
  AuditService,
  AuditLog,
  AuditOperationInfo,
  AuditModuleInfo,
  resolveOperationInfo,
  resolveTargetModule,
  describeAuditEvent,
} from '../services/audit.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AuthService } from '../../../core/auth';

@Component({
  selector: 'app-audit-detail',
  standalone: true,
  imports: [CommonModule, DatePipe, PageHeaderComponent],
  templateUrl: './audit-detail.component.html',
  styleUrl: './audit-detail.component.css',
})
export default class AuditDetailComponent implements OnInit {
  private readonly authService = inject(AuthService);
  auditLog: AuditLog | null = null;
  isLoading = false;
  isAreaScoped = false;
  alert: { type: 'success' | 'error'; message: string } | null = null;
  logId = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private auditService: AuditService
  ) {}

  ngOnInit(): void {
    const url = this.router.url;
    if (url.startsWith('/mi-area')) this.isAreaScoped = true;

    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.back();
      return;
    }
    this.logId = id;
    this.loadDetail(id);
  }

  loadDetail(id: string): void {
    this.isLoading = true;
    const areaId = this.authService.userAreaId();

    const fetch$ = this.isAreaScoped && areaId
      ? this.auditService.findByIdByArea(areaId, id)
      : this.auditService.findById(id);

    fetch$.subscribe({
      next: (log) => {
        this.auditLog = log;
        this.isLoading = false;
      },
      error: () => {
        this.alert = { type: 'error', message: 'No se pudo cargar el registro de auditoría.' };
        this.isLoading = false;
      },
    });
  }

  back(): void {
    this.router.navigate([this.isAreaScoped ? '/mi-area/audit' : '/audit']);
  }

  formatJson(data: unknown): string {
    if (!data) return '—';
    try {
      return JSON.stringify(data, null, 2);
    } catch {
      return String(data);
    }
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

  getChangedFields(log: AuditLog): string[] {
    const fields = log.metadata?.['changedFields'];
    if (!Array.isArray(fields)) return [];
    return fields.filter((f): f is string => typeof f === 'string');
  }
}

import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { UsersService } from '../users/services/users.service';
import { AreasService } from '../areas/services/areas.service';
import { RolesService } from '../roles/services/roles.service';
import { ResourcesService } from '../resources/services/resources.service';
import { AuditService } from '../audit/services/audit.service';
import { AuthService } from '../../core/auth';

interface StatCard {
  icon: string;
  label: string;
  value: number;
  route: string;
  color: string;
  gradient: string;
}

interface QuickAction {
  icon: string;
  label: string;
  route: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export default class DashboardComponent implements OnInit {
  private readonly usersService = inject(UsersService);
  private readonly areasService = inject(AreasService);
  private readonly rolesService = inject(RolesService);
  private readonly resourcesService = inject(ResourcesService);
  private readonly auditService = inject(AuditService);
  readonly authService = inject(AuthService);

  readonly loading = signal(true);
  readonly stats = signal<StatCard[]>([]);
  readonly quickActions = signal<QuickAction[]>([]);

  /** Computed role helpers */
  readonly isSuperAdmin = computed(() => this.authService.isSuperAdmin());
  readonly isAreaAdmin = computed(() => this.authService.isAreaAdmin());
  readonly userRole = computed(() => this.authService.userRole());
  readonly userName = computed(() => this.authService.profile()?.name ?? 'Usuario');
  readonly userAreaName = computed(() => {
    if (this.isSuperAdmin()) return null;
    return this.authService.userAreaName();
  });

  /** Dashboard subtitle changes per role */
  readonly dashboardTitle = computed(() => {
    if (this.isSuperAdmin()) return 'Panel de Administración Global';
    const area = this.userAreaName();
    if (this.isAreaAdmin()) {
      return area ? `Panel de Área — ${area}` : 'Panel de Administración de Área';
    }
    return area ? `Mi Panel — ${area}` : 'Mi Panel';
  });

  readonly dashboardSubtitle = computed(() => {
    if (this.isSuperAdmin()) return 'Resumen general de todos los módulos del sistema';
    const area = this.userAreaName();
    if (this.isAreaAdmin()) {
      return area ? `Resumen de recursos, usuarios y auditoría de ${area}` : 'Resumen de recursos, usuarios y auditoría de tu área';
    }
    return area ? `Tus recursos asignados en el área de ${area}` : 'Tus recursos asignados';
  });

  readonly roleBadge = computed(() => {
    if (this.isSuperAdmin()) {
      return { label: 'Super Admin', class: 'badge--superadmin' };
    }
    if (this.isAreaAdmin()) {
      return { label: 'Admin de Área', class: 'badge--areaadmin' };
    }
    if (this.authService.isAreaUser()) {
      return { label: 'Operador', class: 'badge--operator' };
    }
    const role = this.userRole();
    return { label: role ?? 'Usuario', class: 'badge--default' };
  });

  ngOnInit(): void {
    this.setupQuickActions();
    this.loadStats();
  }

  private setupQuickActions(): void {
    if (this.isSuperAdmin()) {
      this.quickActions.set([
        { icon: 'person_add', label: 'Gestionar Usuarios', route: '/users' },
        { icon: 'add_business', label: 'Gestionar Áreas', route: '/areas' },
        { icon: 'add_box', label: 'Gestionar Recursos', route: '/resources' },
        { icon: 'admin_panel_settings', label: 'Gestionar Roles', route: '/roles' },
        { icon: 'lock', label: 'Gestionar Permisos', route: '/permissions' },
        { icon: 'query_stats', label: 'Ver Auditoría', route: '/audit' },
      ]);
    } else if (this.isAreaAdmin()) {
      this.quickActions.set([
        { icon: 'people', label: 'Usuarios del Área', route: '/mi-area/users' },
        { icon: 'person_add', label: 'Nuevo Usuario', route: '/mi-area/users/new' },
        { icon: 'inventory_2', label: 'Recursos del Área', route: '/mi-area/resources' },
        { icon: 'add_box', label: 'Nuevo Recurso', route: '/mi-area/resources/new' },
        { icon: 'history', label: 'Auditoría del Área', route: '/mi-area/audit' },
      ]);
    } else {
      this.quickActions.set([
        { icon: 'inventory_2', label: 'Mis Recursos', route: '/mis-recursos' },
        { icon: 'add_box', label: 'Nuevo Recurso', route: '/mis-recursos/new' },
      ]);
    }
  }

  private loadStats(): void {
    if (this.isSuperAdmin()) {
      this.loadSuperAdminStats();
    } else if (this.isAreaAdmin()) {
      this.loadAreaAdminStats();
    } else {
      this.loadOperatorStats();
    }
  }

  /* ── SUPERADMIN: todas las métricas globales ── */
  private loadSuperAdminStats(): void {
    const cards: StatCard[] = [
      { icon: 'people', label: 'Usuarios', value: 0, route: '/users', color: '#7c4dff', gradient: 'linear-gradient(135deg, #7c4dff, #651fff)' },
      { icon: 'business', label: 'Áreas', value: 0, route: '/areas', color: '#00bcd4', gradient: 'linear-gradient(135deg, #00bcd4, #0097a7)' },
      { icon: 'admin_panel_settings', label: 'Roles', value: 0, route: '/roles', color: '#ff9800', gradient: 'linear-gradient(135deg, #ff9800, #f57c00)' },
      { icon: 'inventory_2', label: 'Recursos', value: 0, route: '/resources', color: '#00c853', gradient: 'linear-gradient(135deg, #00c853, #00a844)' },
      { icon: 'history', label: 'Auditoría', value: 0, route: '/audit', color: '#ec4899', gradient: 'linear-gradient(135deg, #ec4899, #db2777)' },
    ];

    let completed = 0;
    const totalCalls = 5;
    const checkDone = () => { completed++; if (completed >= totalCalls) { this.stats.set([...cards]); this.loading.set(false); } };

    this.usersService.findAll({ limit: 1 }).subscribe({
      next: (res) => { cards[0] = { ...cards[0], value: res.total }; },
      error: () => checkDone(), complete: checkDone,
    });
    this.areasService.findAll({ limit: 1 }).subscribe({
      next: (res) => { cards[1] = { ...cards[1], value: res.total }; },
      error: () => checkDone(), complete: checkDone,
    });
    this.rolesService.findAll({ limit: 1 }).subscribe({
      next: (res) => { cards[2] = { ...cards[2], value: res.total }; },
      error: () => checkDone(), complete: checkDone,
    });
    this.resourcesService.findAll({ limit: 1 }).subscribe({
      next: (res) => { cards[3] = { ...cards[3], value: res.total }; },
      error: () => checkDone(), complete: checkDone,
    });
    this.auditService.findAll({ limit: 1 }).subscribe({
      next: (res) => { cards[4] = { ...cards[4], value: res.total }; },
      error: () => checkDone(), complete: checkDone,
    });
  }

  /* ── AREA ADMIN: solo métricas de su área (AREA-ADMIN.md) ── */
  private loadAreaAdminStats(): void {
    const areaId = this.authService.userAreaId();
    const cards: StatCard[] = [
      { icon: 'people', label: 'Usuarios del Área', value: 0, route: '/mi-area/users', color: '#7c4dff', gradient: 'linear-gradient(135deg, #7c4dff, #651fff)' },
      { icon: 'inventory_2', label: 'Recursos del Área', value: 0, route: '/mi-area/resources', color: '#00c853', gradient: 'linear-gradient(135deg, #00c853, #00a844)' },
      { icon: 'history', label: 'Auditoría del Área', value: 0, route: '/mi-area/audit', color: '#ff9800', gradient: 'linear-gradient(135deg, #ff9800, #f57c00)' },
    ];

    let completed = 0;
    const totalCalls = 3;
    const checkDone = () => { completed++; if (completed >= totalCalls) { this.stats.set([...cards]); this.loading.set(false); } };

    if (areaId) {
      this.usersService.findAllByArea(areaId, { limit: 1 }).subscribe({
        next: (res) => { cards[0] = { ...cards[0], value: res.total }; },
        error: () => checkDone(), complete: checkDone,
      });
      this.resourcesService.findAllByArea(areaId, { limit: 1 }).subscribe({
        next: (res) => { cards[1] = { ...cards[1], value: res.total }; },
        error: () => checkDone(), complete: checkDone,
      });
      this.auditService.findAllByArea(areaId, { limit: 1 }).subscribe({
        next: (res) => { cards[2] = { ...cards[2], value: res.total }; },
        error: () => checkDone(), complete: checkDone,
      });
    } else {
      this.loading.set(false);
      this.stats.set(cards);
    }
  }

  /* ── OPERADOR/USUARIO NORMAL: solo sus recursos (AREA-USER.md) ── */
  private loadOperatorStats(): void {
    const cards: StatCard[] = [
      { icon: 'inventory_2', label: 'Mis Recursos', value: 0, route: '/mis-recursos', color: '#00c853', gradient: 'linear-gradient(135deg, #00c853, #00a844)' },
    ];

    const areaId = this.authService.userAreaId();
    if (areaId) {
      this.resourcesService.findAllByAreaUser(areaId, { limit: 1 }).subscribe({
        next: (res) => { cards[0] = { ...cards[0], value: res.total }; this.stats.set([...cards]); this.loading.set(false); },
        error: () => { this.stats.set(cards); this.loading.set(false); },
      });
    } else {
      this.resourcesService.findAll({ limit: 1 }).subscribe({
        next: (res) => { cards[0] = { ...cards[0], value: res.total }; this.stats.set([...cards]); this.loading.set(false); },
        error: () => { this.stats.set(cards); this.loading.set(false); },
      });
    }
  }
}

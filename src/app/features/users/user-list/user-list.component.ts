import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';

import { UsersService, User, ListUsersParams, CreateUserDto, UpdateUserDto } from '../services/users.service';
import { RolesService, Role } from '../../roles/services/roles.service';
import { AreasService, Area } from '../../areas/services/areas.service';
import { PermissionsService } from '../../permissions/services/permissions.service';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AuthService } from '../../../core/auth';
import { generateUUID } from '../../../core/utils/uuid.util';
import { compressImage } from '../../../core/utils/image-compress.util';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, StatusBadgeComponent, PageHeaderComponent],
  templateUrl: './user-list.component.html',
  styleUrl: './user-list.component.css',
})
export default class UserListComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly rolesService = inject(RolesService);
  private readonly areasService = inject(AreasService);
  private readonly permissionsService = inject(PermissionsService);

  /* ─── estado ─── */
  users: User[] = [];
  avatarUrls: Record<string, string> = {};
  isLoading = false;
  isToggling: Record<string, boolean> = {};   // track por ID para deshabilitar el botón
  isDeleting: Record<string, boolean> = {};   // track por ID para deshabilitar el botón al eliminar
  alert: { type: 'success' | 'error'; message: string } | null = null;

  /* ─── modal estado ─── */
  isModalOpen = false;
  modalMode: 'create' | 'edit' | 'view' = 'create';
  selectedUser: User | null = null;
  userForm!: FormGroup;
  roles: Role[] = [];
  areas: Area[] = [];
  isSaving = false;

  /* ─── avatar en modal ─── */
  selectedAvatarFile: File | null = null;
  avatarPreviewUrl: string | null = null;
  isAvatarRemoved = false;

  /* ─── paginación ─── */
  page = 1;
  limit = 20;
  total = 0;
  totalPages = 0;

  /* ─── búsqueda ─── */
  searchTerm = '';
  filterActive: boolean | undefined = undefined;
  private searchInput$ = new Subject<string>();
  private destroy$ = new Subject<void>();

  /* ─── contexto por rol ─── */
  isAreaScoped = false;
  pageTitle = 'Usuarios';
  pageSubtitle = 'Gestión de usuarios del sistema';
  /** Controla si el admin de área puede crear usuarios (false, no puede) */
  canCreate = true;
  /** Controla si puede toggle usuario (area admin sí puede desactivar usuarios de su área) */
  canToggle = true;

  constructor(
    private usersService: UsersService,
    private router: Router
  ) {}

  /* ════════════ ciclo de vida ════════════ */

  ngOnInit(): void {
    this.detectScope();
    this.buildForm();
    this.loadSelectData();
    this.loadData();

    // Búsqueda con debounce de 400ms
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

  /* ════════════ detección de scope ════════════ */

  private detectScope(): void {
    const data = this.route.snapshot.data;
    const url = this.router.url;

    if (data['areaScoped'] || url.startsWith('/mi-area')) {
      this.isAreaScoped = true;
      this.pageTitle = 'Usuarios del Área';
      this.pageSubtitle = `Usuarios asignados a ${this.authService.profile()?.area?.name ?? 'tu departamento'}`;
      this.canCreate = true;
      this.canToggle = true;
    } else {
      this.pageTitle = 'Usuarios';
      this.pageSubtitle = 'Gestión global de usuarios del sistema';
      this.canCreate = true;
      this.canToggle = true;
    }
  }

  /* ════════════ carga de datos ════════════ */

  loadData(): void {
    this.isLoading = true;

    const params: ListUsersParams = {
      page: this.page,
      limit: this.limit,
      q: this.searchTerm || undefined,
      isActive: this.filterActive,
    };

    if (this.isAreaScoped) {
      const areaId = this.authService.userAreaId();
      if (!areaId) {
        this.showAlert('error', 'No se pudo determinar el área asignada.');
        this.isLoading = false;
        return;
      }
      this.usersService.findAllByArea(areaId, params).subscribe({
        next: (res) => {
          this.users = res.data;
          this.total = res.total;
          this.totalPages = res.totalPages;
          this.isLoading = false;
          this.loadAvatars();
        },
        error: () => {
          this.showAlert('error', 'Error al cargar usuarios del área.');
          this.isLoading = false;
        },
      });
    } else {
      this.usersService.findAll(params).subscribe({
        next: (res) => {
          this.users = res.data;
          this.total = res.total;
          this.totalPages = res.totalPages;
          this.isLoading = false;
          this.loadAvatars();
        },
        error: () => {
          this.showAlert('error', 'Error al cargar usuarios. Verifica que el servidor esté activo.');
          this.isLoading = false;
        },
      });
    }
  }

  private loadAvatars(): void {
    const areaId = this.isAreaScoped ? this.authService.userAreaId() ?? undefined : undefined;
    for (const user of this.users) {
      const hasAvatar = !!(user.avatarS3Key || (user as any).avatar_s3_key);
      const needsUrl = !this.avatarUrls[user.id] || this.avatarUrls[user.id].startsWith('blob:');
      if (hasAvatar && needsUrl) {
        this.usersService.getAvatar(user.id, areaId).subscribe({
          next: (res) => {
            if (res?.url) {
              this.avatarUrls[user.id] = res.url;
            }
          },
          error: () => {},
        });
      }
    }
  }

  /* ════════════ búsqueda y filtros ════════════ */

  onSearch(term: string): void {
    this.searchInput$.next(term);
  }

  onFilterChange(value: string): void {
    this.filterActive = value === '' ? undefined : value === 'true';
    this.page = 1;
    this.loadData();
  }

  /* ════════════ modal y formulario ════════════ */

  private buildForm(): void {
    const defaultAreaId = this.isAreaScoped ? this.authService.userAreaId() : null;
    this.userForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      roleId: [null, Validators.required],
      areaId: [defaultAreaId],
    });
    if (this.isAreaScoped) {
      this.userForm.get('areaId')?.disable();
    }
  }

  private loadSelectData(): void {
    if (this.isAreaScoped) {
      // En contexto de área solo se permiten roles no administrativos
      // Se evita llamar a /admin/roles que retorna 403 (solo superadmin)
      this.roles = [
        { id: 4, name: 'usuario normal', description: 'Operador del área', isActive: true, createdAt: '', updatedAt: '' },
        { id: 6, name: 'Usuario Regular', description: 'Usuario regular del área', isActive: true, createdAt: '', updatedAt: '' },
      ];
      return;
    }

    this.rolesService.findAll({ limit: 100 }).subscribe({
      next: (res) => {
        this.roles = res.data;
      },
      error: () => {},
    });

    this.areasService.findAll({ limit: 100 }).subscribe({
      next: (res) => (this.areas = res.data.filter((a) => a.isActive)),
      error: () => {},
    });
  }

  async onAvatarFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const rawFile = input.files[0];

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(rawFile.type)) {
      this.showAlert('error', 'Formato no admitido. Selecciona una imagen JPEG, PNG o WebP.');
      input.value = '';
      return;
    }

    if (rawFile.size > 20 * 1024 * 1024) {
      this.showAlert('error', 'La imagen no debe superar los 20 MiB.');
      input.value = '';
      return;
    }

    try {
      // Redimensionar y comprimir a 512x512 JPEG (~50KB) en el navegador
      // Esto elimina el error HTTP 413 de Nginx y garantiza una subida instantánea
      const compressed = await compressImage(rawFile, 512, 0.88);
      this.selectedAvatarFile = compressed;
      this.avatarPreviewUrl = URL.createObjectURL(compressed);
      this.isAvatarRemoved = false;
    } catch {
      this.selectedAvatarFile = rawFile;
      this.avatarPreviewUrl = URL.createObjectURL(rawFile);
      this.isAvatarRemoved = false;
    }
  }

  removeAvatar(): void {
    this.selectedAvatarFile = null;
    this.avatarPreviewUrl = null;
    this.isAvatarRemoved = true;
  }

  openCreateModal(): void {
    this.modalMode = 'create';
    this.selectedUser = null;
    this.selectedAvatarFile = null;
    this.avatarPreviewUrl = null;
    this.isAvatarRemoved = false;
    const defaultAreaId = this.isAreaScoped ? this.authService.userAreaId() : null;
    this.userForm.reset({
      name: '',
      email: '',
      roleId: this.roles.length > 0 ? this.roles[0].id : null,
      areaId: defaultAreaId,
    });
    this.isModalOpen = true;
  }

  openEditModal(user: User): void {
    this.modalMode = 'edit';
    this.selectedUser = user;
    this.selectedAvatarFile = null;
    this.isAvatarRemoved = false;
    this.avatarPreviewUrl = this.avatarUrls[user.id] || user.avatarUrl || null;
    if (!this.avatarPreviewUrl && (user.avatarS3Key || (user as any).avatar_s3_key)) {
      const areaId = this.isAreaScoped ? this.authService.userAreaId() ?? undefined : undefined;
      this.usersService.getAvatar(user.id, areaId).subscribe({
        next: (res) => {
          if (res?.url) {
            this.avatarUrls[user.id] = res.url;
            if (this.selectedUser?.id === user.id && !this.selectedAvatarFile && !this.isAvatarRemoved) {
              this.avatarPreviewUrl = res.url;
            }
          }
        },
        error: () => {},
      });
    }

    this.userForm.patchValue({
      name: user.name,
      email: user.email,
      roleId: user.roleId,
      areaId: user.areaId,
    });
    if (this.isAreaScoped) {
      this.userForm.get('roleId')?.disable();
    } else {
      this.userForm.get('roleId')?.enable();
    }
    this.isModalOpen = true;
  }

  openViewModal(user: User): void {
    this.modalMode = 'view';
    this.selectedUser = user;
    this.avatarPreviewUrl = this.avatarUrls[user.id] || user.avatarUrl || null;
    if (!this.avatarPreviewUrl && (user.avatarS3Key || (user as any).avatar_s3_key)) {
      const areaId = this.isAreaScoped ? this.authService.userAreaId() ?? undefined : undefined;
      this.usersService.getAvatar(user.id, areaId).subscribe({
        next: (res) => {
          if (res?.url) {
            this.avatarUrls[user.id] = res.url;
            if (this.selectedUser?.id === user.id) {
              this.avatarPreviewUrl = res.url;
            }
          }
        },
        error: () => {},
      });
    }
    this.isModalOpen = true;
  }

  closeModal(): void {
    this.isModalOpen = false;
    this.selectedUser = null;
    this.selectedAvatarFile = null;
    this.avatarPreviewUrl = null;
    this.isAvatarRemoved = false;
  }

  getSelectedArea(): Area | undefined {
    const areaId = this.userForm.get('areaId')?.value;
    if (!areaId) return undefined;
    return this.areas.find((a) => a.id === areaId);
  }

  getSelectedRole(): Role | undefined {
    const roleId = this.userForm.get('roleId')?.value;
    if (!roleId) return undefined;
    return this.roles.find((r) => r.id === roleId);
  }

  get contextualRoles(): Role[] {
    const activeRoles = this.roles.filter((r) => r.isActive);
    if (this.isAreaScoped) {
      return activeRoles.filter((r) => !r.name.toLowerCase().includes('admin'));
    }
    return activeRoles;
  }

  getRoleDisplayLabel(role: Role): string {
    const selectedArea = this.getSelectedArea();
    const nameLower = role.name.toLowerCase();

    if (nameLower === 'administrador') {
      return selectedArea
        ? `👔 Administrador de Área — Responsable de ${selectedArea.name}`
        : '👔 Administrador de Área (Requiere asignar un área)';
    }
    if (nameLower === 'superadministrador') {
      return '🛡️ Superadministrador — Acceso Global Total a todos los módulos';
    }
    if (nameLower === 'usuario normal') {
      return selectedArea
        ? `👤 Operador / Usuario Normal — Asignado a ${selectedArea.name}`
        : '👤 Operador / Usuario Normal';
    }
    if (selectedArea) {
      return `📋 ${role.name} — En ${selectedArea.name}`;
    }
    return `📋 ${role.name}`;
  }

  onAreaChange(): void {
    const areaId = this.userForm.get('areaId')?.value;
    const currentRoleId = this.userForm.get('roleId')?.value;
    const currentRole = this.roles.find((r) => r.id === currentRoleId);

    // Si seleccionó un área y el rol actual era superadmin, sugerir administrador de área
    if (areaId && currentRole?.name.toLowerCase() === 'superadministrador') {
      const adminRole = this.roles.find((r) => r.name.toLowerCase() === 'administrador');
      if (adminRole) {
        this.userForm.patchValue({ roleId: adminRole.id });
      }
    }
    // Si deseleccionó área y el rol actual era administrador, sugerir superadmin
    if (!areaId && currentRole?.name.toLowerCase() === 'administrador') {
      const superRole = this.roles.find((r) => r.name.toLowerCase() === 'superadministrador');
      if (superRole) {
        this.userForm.patchValue({ roleId: superRole.id });
      }
    }
  }

  get roleHelpBanner(): { title: string; text: string; icon: string; styleClass: string } | null {
    const role = this.getSelectedRole();
    if (!role) return null;
    const roleLower = role.name.toLowerCase();
    const area = this.getSelectedArea();

    if (roleLower === 'administrador') {
      if (area) {
        return {
          title: `Administrador de ${area.name}`,
          text: `Este usuario tendrá privilegios para administrar recursos, usuarios y auditoría exclusivamente dentro de ${area.name}.`,
          icon: 'verified_user',
          styleClass: 'role-banner--admin',
        };
      }
      return {
        title: 'Administrador de Área (Sin área asignada)',
        text: '¡Atención! Para que este usuario pueda ingresar y gestionar su departamento, debes seleccionar un área en el paso 1.',
        icon: 'warning',
        styleClass: 'role-banner--warning',
      };
    }

    if (roleLower === 'superadministrador') {
      return {
        title: 'Super Administrador Global',
        text: 'Este usuario tendrá control absoluto sobre todas las áreas, usuarios, roles, permisos y auditoría de todo el sistema.',
        icon: 'security',
        styleClass: 'role-banner--super',
      };
    }

    if (roleLower === 'usuario normal') {
      return {
        title: `Operador / Usuario de ${area?.name || 'su área'}`,
        text: `Podrá consultar los recursos del catálogo y solicitar recursos para su departamento (${area?.name || 'área asignada'}).`,
        icon: 'person',
        styleClass: 'role-banner--operator',
      };
    }

    return {
      title: `Rol: ${role.name}`,
      text: role.description || 'Rol configurado en el sistema con permisos personalizados.',
      icon: 'info',
      styleClass: 'role-banner--info',
    };
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('app-modal-overlay')) {
      this.closeModal();
    }
  }

  saveUserModal(): void {
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    this.isSaving = true;
    const value = this.userForm.getRawValue();
    const areaId = this.isAreaScoped ? this.authService.userAreaId() : value.areaId;

    const finishSave = (userId: string, successMsg: string) => {
      const handleAvatar = (callback: () => void) => {
        const targetArea = this.isAreaScoped ? (this.authService.userAreaId() ?? undefined) : undefined;
        if (this.selectedAvatarFile && userId) {
          const upload$ = this.isAreaScoped && targetArea
            ? this.usersService.uploadAvatarByArea(targetArea, userId, this.selectedAvatarFile)
            : this.usersService.uploadAvatar(userId, this.selectedAvatarFile);

          upload$.subscribe({
            next: () => {
              // Obtener URL firmada definitiva desde S3 y actualizar estado
              this.usersService.getAvatar(userId, targetArea).subscribe({
                next: (res) => {
                  if (res?.url) {
                    this.avatarUrls[userId] = res.url;
                    if (this.authService.profile()?.id === userId) {
                      this.authService.updateAvatarUrl(res.url);
                    }
                  }
                  callback();
                },
                error: () => {
                  if (this.avatarPreviewUrl) {
                    this.avatarUrls[userId] = this.avatarPreviewUrl;
                  }
                  callback();
                },
              });
            },
            error: (err) => {
              const msg = err?.status === 413
                ? 'La imagen supera el límite permitido por el servidor (413).'
                : `${successMsg}, pero ocurrió un error al subir el avatar a S3.`;
              this.showAlert('error', msg);
              callback();
            },
          });
        } else if (this.isAvatarRemoved && this.modalMode === 'edit' && userId) {
          this.usersService.deleteAvatar(userId, targetArea).subscribe({
            next: () => {
              delete this.avatarUrls[userId];
              if (this.authService.profile()?.id === userId) {
                this.authService.updateAvatarUrl(null);
              }
              callback();
            },
            error: () => callback(),
          });
        } else {
          callback();
        }
      };

      handleAvatar(() => {
        this.checkAndSyncAreaAdminPermission(Number(value.roleId), areaId);
        this.isSaving = false;
        this.closeModal();
        this.showAlert('success', successMsg);
        this.loadData();
      });
    };

    if (this.modalMode === 'edit' && this.selectedUser) {
      const dto: UpdateUserDto = {
        name: value.name,
        email: value.email,
        roleId: Number(value.roleId),
        areaId: areaId || null,
      };

      const update$ = this.isAreaScoped && areaId
        ? this.usersService.updateByArea(areaId, this.selectedUser.id, dto)
        : this.usersService.update(this.selectedUser.id, dto);

      update$.subscribe({
        next: () => {
          finishSave(this.selectedUser!.id, 'Usuario actualizado correctamente.');
        },
        error: (err) => {
          this.isSaving = false;
          this.showAlert('error', err.error?.message || 'Error al actualizar el usuario.');
        },
      });
    } else {
      const dto: CreateUserDto = {
        name: value.name,
        email: value.email,
        googleSub: `pending_${generateUUID()}`,
        roleId: Number(value.roleId),
        areaId: areaId || null,
      };

      const create$ = this.isAreaScoped && areaId
        ? this.usersService.createByArea(areaId, dto)
        : this.usersService.create(dto);

      create$.subscribe({
        next: (createdUser) => {
          const newUserId = createdUser?.id || '';
          finishSave(newUserId, 'Usuario creado correctamente.');
        },
        error: (err) => {
          this.isSaving = false;
          this.showAlert('error', err.error?.message || 'Error al crear el usuario.');
        },
      });
    }
  }

  /**
   * Si el usuario fue asignado como 'administrador' de un área, asegura
   * que exista el permiso de esa área vinculado a su rol en role_permissions.
   */
  private checkAndSyncAreaAdminPermission(roleId?: number | null, areaId?: string | null): void {
    if (!roleId || !areaId) return;
    const role = this.roles.find((r) => r.id === roleId);
    if (!role || role.name.toLowerCase() !== 'administrador') return;
    const area = this.areas.find((a) => a.id === areaId);
    if (!area) return;

    const areaName = area.name;
    const slug = areaName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

    this.permissionsService.findAll({ limit: 100 }).subscribe({
      next: (permRes) => {
        const existing = permRes.data.find((p) => p.module === areaName);
        if (existing) {
          this.linkPermissionToRole(role.id, existing.id);
        } else {
          this.permissionsService.create({
            key: `${slug}.manage`,
            name: `Administración ${areaName}`,
            module: areaName,
            description: `Permiso administrativo para gestionar el área ${areaName}`,
          }).subscribe({
            next: (created) => this.linkPermissionToRole(role.id, created.id),
            error: () => {},
          });
        }
      },
      error: () => {},
    });
  }

  private linkPermissionToRole(roleId: number, permissionId: number): void {
    this.rolesService.getPermissions(roleId).subscribe({
      next: (currentPerms: any) => {
        const list: { id: number }[] = Array.isArray(currentPerms)
          ? currentPerms
          : currentPerms?.permissions || [];
        const ids = new Set(list.map((p) => p.id));
        if (!ids.has(permissionId)) {
          ids.add(permissionId);
          this.rolesService.setPermissions(roleId, Array.from(ids)).subscribe({ error: () => {} });
        }
      },
      error: () => {},
    });
  }

  getRoleName(roleId?: number | null): string {
    if (!roleId) return 'Sin rol';
    const r = this.roles.find((role) => role.id === roleId);
    if (r?.name) return r.name;

    const fallbackMap: Record<number, string> = {
      1: 'superadministrador',
      2: 'superadministrador',
      3: 'administrador',
      4: 'usuario normal',
      5: 'auditor',
      6: 'Usuario Regular',
      7: 'Operador',
    };
    return fallbackMap[roleId] ?? `Rol ${roleId}`;
  }

  getRoleBadgeClass(roleId?: number | null): string {
    const name = this.getRoleName(roleId).toLowerCase();
    if (name.includes('super')) return 'role-chip--super';
    if (name.includes('admin')) return 'role-chip--admin';
    if (name.includes('audit')) return 'role-chip--audit';
    return 'role-chip--user';
  }

  getAreaName(areaId?: string | null): string {
    if (!areaId) return 'Sin área asignada';
    const a = this.areas.find((area) => area.id === areaId);
    return a ? a.name : areaId;
  }

  isInvalid(field: string): boolean {
    const ctrl = this.userForm.get(field);
    return !!(ctrl && ctrl.invalid && ctrl.touched);
  }

  getError(field: string): string {
    const ctrl = this.userForm.get(field);
    if (!ctrl || !ctrl.errors) return '';
    if (ctrl.errors['required']) return 'Este campo es requerido.';
    if (ctrl.errors['email']) return 'Ingresa un email válido.';
    if (ctrl.errors['minlength']) return `Mínimo ${ctrl.errors['minlength'].requiredLength} caracteres.`;
    return 'Campo inválido.';
  }

  /* ════════════ acciones ════════════ */

  navigateToNew(): void {
    this.openCreateModal();
  }

  navigateToEdit(id: string): void {
    const u = this.users.find((item) => item.id === id);
    if (u) {
      this.openEditModal(u);
    } else {
      this.usersService.findById(id).subscribe({
        next: (user) => this.openEditModal(user),
        error: () => this.showAlert('error', 'No se pudo cargar el usuario.'),
      });
    }
  }

  toggleUser(user: User): void {
    this.isToggling[user.id] = true;

    const areaId = this.authService.userAreaId();
    const action$ = this.isAreaScoped && areaId
      ? this.usersService.toggleByArea(areaId, user.id, user.isActive)
      : this.usersService.toggle(user.id, user.isActive);

    action$.subscribe({
      next: (updated) => {
        // Actualizar localmente sin recargar toda la lista
        const idx = this.users.findIndex((u) => u.id === updated.id);
        if (idx !== -1) this.users[idx] = updated;
        this.isToggling[user.id] = false;
        this.showAlert('success', `Usuario ${updated.isActive ? 'activado' : 'desactivado'} correctamente.`);
      },
      error: () => {
        this.isToggling[user.id] = false;
        this.showAlert('error', 'No se pudo cambiar el estado del usuario.');
      },
    });
  }

  deleteUser(user: User): void {
    const confirmMsg = `¿Estás seguro de que deseas eliminar al usuario "${user.name || user.email}"?`;
    if (!confirm(confirmMsg)) return;

    this.isDeleting[user.id] = true;
    const areaId = this.authService.userAreaId();
    const action$ = this.isAreaScoped && areaId
      ? this.usersService.removeByArea(areaId, user.id)
      : this.usersService.remove(user.id);

    action$.subscribe({
      next: () => {
        this.users = this.users.filter((u) => u.id !== user.id);
        this.total = Math.max(0, this.total - 1);
        delete this.isDeleting[user.id];
        delete this.avatarUrls[user.id];
        this.showAlert('success', 'Usuario eliminado correctamente.');
      },
      error: () => {
        delete this.isDeleting[user.id];
        this.showAlert('error', 'No se pudo eliminar el usuario.');
      },
    });
  }

  /* ════════════ paginación ════════════ */

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages) return;
    this.page = p;
    this.loadData();
  }

  get pages(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  /* ════════════ alertas ════════════ */

  showAlert(type: 'success' | 'error', message: string): void {
    this.alert = { type, message };
    setTimeout(() => (this.alert = null), 3500);
  }

  /* ════════════ trackBy ════════════ */

  trackById(_: number, user: User): string {
    return user.id;
  }
}

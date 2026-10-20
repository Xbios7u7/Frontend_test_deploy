import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { UsersService, User, CreateUserDto, UpdateUserDto } from '../services/users.service';
import { AreasService, Area } from '../../areas/services/areas.service';
import { RolesService, Role } from '../../roles/services/roles.service';
import { PermissionsService } from '../../permissions/services/permissions.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AuthService } from '../../../core/auth';
import { generateUUID } from '../../../core/utils/uuid.util';
import { compressImage } from '../../../core/utils/image-compress.util';

@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, PageHeaderComponent],
  templateUrl: './user-form.component.html',
  styleUrl: './user-form.component.css',
})
export default class UserFormComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly permissionsService = inject(PermissionsService);
  form!: FormGroup;
  isLoading = false;
  isSaving = false;
  isEditMode = false;
  isAreaScoped = false;
  userId: string | null = null;

  roles: Role[] = [];
  areas: Area[] = [];

  alert: { type: 'success' | 'error'; message: string } | null = null;

  /* ─── Avatar ─── */
  avatarPreviewUrl: string | null = null;
  selectedAvatarFile: File | null = null;
  isDeletingAvatar = false;

  constructor(
    private fb: FormBuilder,
    private usersService: UsersService,
    private rolesService: RolesService,
    private areasService: AreasService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  /* ════════════ ciclo de vida ════════════ */

  ngOnInit(): void {
    this.detectScope();
    this.buildForm();
    this.loadSelectData();

    this.userId = this.route.snapshot.paramMap.get('id');
    if (this.userId) {
      this.isEditMode = true;
      this.loadUser(this.userId);
    }
  }

  private detectScope(): void {
    const data = this.route.snapshot.data;
    const url = this.router.url;
    if (data['areaScoped'] || url.startsWith('/mi-area')) {
      this.isAreaScoped = true;
    }
  }

  /* ════════════ formulario ════════════ */

  private buildForm(): void {
    const areaId = this.isAreaScoped ? this.authService.userAreaId() : null;

    this.form = this.fb.group({
      name:      ['', [Validators.required, Validators.minLength(2)]],
      email:     ['', [Validators.required, Validators.email]],
      googleSub: [''],
      roleId:    [null, Validators.required],
      areaId:    [areaId],
    });

    if (this.isAreaScoped) {
      this.form.get('areaId')?.disable();
    }
  }

  /* ════════════ carga de datos ════════════ */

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
        this.roles = res.data.filter((r) => r.isActive);
      },
      error: () => {},
    });

    this.areasService.findAll({ limit: 100 }).subscribe({
      next: (res) => (this.areas = res.data.filter((a) => a.isActive)),
      error: () => {},
    });
  }

  private loadUser(id: string): void {
    this.isLoading = true;
    const areaId = this.authService.userAreaId();
    const fetch$ = this.isAreaScoped && areaId
      ? this.usersService.findByIdByArea(areaId, id)
      : this.usersService.findById(id);

    fetch$.subscribe({
      next: (user: User) => {
        this.form.patchValue({
          name:      user.name,
          email:     user.email,
          googleSub: user.googleSub,
          roleId:    user.roleId,
          areaId:    user.areaId,
        });
        // googleSub no se puede cambiar en edición
        this.form.get('googleSub')?.disable();
        // Area admin no puede cambiar roleId (AREA-ADMIN.md)
        if (this.isAreaScoped) {
          this.form.get('roleId')?.disable();
        }

        // Cargar avatar existente si tiene registrado en S3
        if (user.avatarS3Key || (user as any).avatar_s3_key) {
          const areaParam = this.isAreaScoped && areaId ? areaId : undefined;
          this.usersService.getAvatar(id, areaParam).subscribe({
            next: (res) => {
              if (res?.url) this.avatarPreviewUrl = res.url;
            },
            error: () => {
              this.avatarPreviewUrl = null;
            },
          });
        }

        this.isLoading = false;
      },
      error: () => {
        this.showAlert('error', 'No se pudo cargar el usuario.');
        this.isLoading = false;
      },
    });
  }

  /* ════════════ avatar handlers ════════════ */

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
      const compressed = await compressImage(rawFile, 512, 0.88);
      this.selectedAvatarFile = compressed;
      this.avatarPreviewUrl = URL.createObjectURL(compressed);
    } catch {
      this.selectedAvatarFile = rawFile;
      this.avatarPreviewUrl = URL.createObjectURL(rawFile);
    }
  }

  removeAvatar(): void {
    const areaId = this.isAreaScoped ? this.authService.userAreaId() ?? undefined : undefined;
    if (this.isEditMode && this.userId) {
      this.isDeletingAvatar = true;
      this.usersService.deleteAvatar(this.userId, areaId).subscribe({
        next: () => {
          this.isDeletingAvatar = false;
          this.selectedAvatarFile = null;
          this.avatarPreviewUrl = null;
          this.showAlert('success', 'Avatar eliminado correctamente.');
        },
        error: () => {
          this.isDeletingAvatar = false;
          this.showAlert('error', 'No se pudo eliminar el avatar.');
        },
      });
    } else {
      this.selectedAvatarFile = null;
      this.avatarPreviewUrl = null;
    }
  }

  /* ════════════ guardar ════════════ */

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving = true;
    const value = this.form.getRawValue();
    const areaId = this.isAreaScoped ? this.authService.userAreaId() : value.areaId;
    const returnRoute = this.isAreaScoped ? '/mi-area/users' : '/users';

    const handleAvatarUpload = (targetUserId: string, successMsg: string) => {
      if (this.selectedAvatarFile) {
        const upload$ = this.isAreaScoped && areaId
          ? this.usersService.uploadAvatarByArea(areaId, targetUserId, this.selectedAvatarFile)
          : this.usersService.uploadAvatar(targetUserId, this.selectedAvatarFile);

        upload$.subscribe({
          next: () => {
            this.isSaving = false;
            this.showAlert('success', `${successMsg} y avatar subido.`);
            setTimeout(() => this.router.navigate([returnRoute]), 1200);
          },
          error: () => {
            this.isSaving = false;
            this.showAlert('error', `${successMsg}, pero ocurrió un error al subir el avatar.`);
            setTimeout(() => this.router.navigate([returnRoute]), 2000);
          },
        });
      } else {
        this.isSaving = false;
        this.showAlert('success', successMsg);
        setTimeout(() => this.router.navigate([returnRoute]), 1200);
      }
    };

    if (this.isEditMode && this.userId) {
      const dto: UpdateUserDto = {
        name:   value.name,
        email:  value.email,
        roleId: Number(value.roleId),
        areaId: areaId || null,
      };

      const update$ = this.isAreaScoped && areaId
        ? this.usersService.updateByArea(areaId, this.userId, dto)
        : this.usersService.update(this.userId, dto);

      update$.subscribe({
        next: () => {
          this.checkAndSyncAreaAdminPermission(Number(value.roleId), areaId);
          handleAvatarUpload(this.userId!, 'Usuario actualizado correctamente');
        },
        error: (err) => {
          this.isSaving = false;
          this.showAlert('error', err.error?.message || 'Error al actualizar el usuario.');
        },
      });
    } else {
      const dto: CreateUserDto = {
        name:      value.name,
        email:     value.email,
        googleSub: value.googleSub?.trim() || `pending_${generateUUID()}`,
        roleId:    Number(value.roleId),
        areaId:    areaId || null,
      };

      const create$ = this.isAreaScoped && areaId
        ? this.usersService.createByArea(areaId, dto)
        : this.usersService.create(dto);

      create$.subscribe({
        next: (createdUser: User) => {
          this.checkAndSyncAreaAdminPermission(Number(value.roleId), areaId);
          handleAvatarUpload(createdUser.id, 'Usuario creado correctamente');
        },
        error: (err) => {
          this.isSaving = false;
          this.showAlert('error', err.error?.message || 'Error al crear el usuario.');
        },
      });
    }
  }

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

  cancel(): void {
    this.router.navigate([this.isAreaScoped ? '/mi-area/users' : '/users']);
  }

  /* ════════════ helpers contextualizados de rol y área ════════════ */

  getSelectedArea(): Area | undefined {
    const areaId = this.form.get('areaId')?.value;
    if (!areaId) return undefined;
    return this.areas.find((a) => a.id === areaId);
  }

  getSelectedRole(): Role | undefined {
    const roleId = this.form.get('roleId')?.value;
    if (!roleId) return undefined;
    return this.roles.find((r) => r.id === roleId);
  }

  get contextualRoles(): Role[] {
    if (this.isAreaScoped) {
      return this.roles.filter((r) => !r.name.toLowerCase().includes('admin'));
    }
    return this.roles;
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
    const areaId = this.form.get('areaId')?.value;
    const currentRoleId = this.form.get('roleId')?.value;
    const currentRole = this.roles.find((r) => r.id === currentRoleId);

    if (areaId && currentRole?.name.toLowerCase() === 'superadministrador') {
      const adminRole = this.roles.find((r) => r.name.toLowerCase() === 'administrador');
      if (adminRole) {
        this.form.patchValue({ roleId: adminRole.id });
      }
    }
    if (!areaId && currentRole?.name.toLowerCase() === 'administrador') {
      const superRole = this.roles.find((r) => r.name.toLowerCase() === 'superadministrador');
      if (superRole) {
        this.form.patchValue({ roleId: superRole.id });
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

  /* ════════════ helpers ════════════ */

  showAlert(type: 'success' | 'error', message: string): void {
    this.alert = { type, message };
    if (type === 'error') {
      setTimeout(() => (this.alert = null), 4000);
    }
  }

  isInvalid(field: string): boolean {
    const ctrl = this.form.get(field);
    return !!(ctrl && ctrl.invalid && ctrl.touched);
  }

  getError(field: string): string {
    const ctrl = this.form.get(field);
    if (!ctrl || !ctrl.errors) return '';
    if (ctrl.errors['required']) return 'Este campo es requerido.';
    if (ctrl.errors['email']) return 'Ingresa un email válido.';
    if (ctrl.errors['minlength']) return `Mínimo ${ctrl.errors['minlength'].requiredLength} caracteres.`;
    return 'Campo inválido.';
  }
}

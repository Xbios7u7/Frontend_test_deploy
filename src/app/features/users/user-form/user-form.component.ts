import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { UsersService, User, CreateUserDto, UpdateUserDto } from '../services/users.service';
import { AreasService, Area } from '../../areas/services/areas.service';
import { RolesService, Role } from '../../roles/services/roles.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { AuthService } from '../../../core/auth';
import { generateUUID } from '../../../core/utils/uuid.util';

@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, PageHeaderComponent],
  templateUrl: './user-form.component.html',
  styleUrl: './user-form.component.css',
})
export default class UserFormComponent implements OnInit {
  private readonly authService = inject(AuthService);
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
    // Carga roles y áreas para los dropdowns
    this.rolesService.findAll({ limit: 100 }).subscribe({
      next: (res) => {
        let activeRoles = res.data.filter((r) => r.isActive);
        // Si es area admin, solo permitir roles no administrativos (AREA-ADMIN.md)
        if (this.isAreaScoped) {
          activeRoles = activeRoles.filter((r) => {
            const lower = r.name.toLowerCase();
            return !lower.includes('admin');
          });
        }
        this.roles = activeRoles;
      },
      error: () => {
        if (this.isAreaScoped) {
          this.roles = [
            { id: 4, name: 'usuario normal', description: 'Operador del área', isActive: true, createdAt: '', updatedAt: '' },
            { id: 6, name: 'Usuario Regular', description: 'Usuario regular del área', isActive: true, createdAt: '', updatedAt: '' },
          ];
        }
      },
    });

    if (!this.isAreaScoped) {
      this.areasService.findAll({ limit: 100 }).subscribe({
        next: (res) => (this.areas = res.data.filter((a) => a.isActive)),
        error: () => {},
      });
    }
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

  onAvatarFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      this.showAlert('error', 'Formato no admitido. Selecciona una imagen JPEG, PNG o WebP.');
      input.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.showAlert('error', 'La imagen no debe superar los 5 MiB.');
      input.value = '';
      return;
    }

    this.selectedAvatarFile = file;
    this.avatarPreviewUrl = URL.createObjectURL(file);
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
        next: () => handleAvatarUpload(this.userId!, 'Usuario actualizado correctamente'),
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
        next: (createdUser: User) => handleAvatarUpload(createdUser.id, 'Usuario creado correctamente'),
        error: (err) => {
          this.isSaving = false;
          this.showAlert('error', err.error?.message || 'Error al crear el usuario.');
        },
      });
    }
  }

  cancel(): void {
    this.router.navigate([this.isAreaScoped ? '/mi-area/users' : '/users']);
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

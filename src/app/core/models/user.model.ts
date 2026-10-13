export interface User {
  id: string;
  name: string;
  email: string;
  googleSub: string;
  authProvider: 'GOOGLE';
  avatarUrl: string | null;
  roleId: number;
  areaId: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserDto {
  name: string;
  email: string;
  googleSub: string;
  roleId: number;
  areaId?: string | null;
  avatarUrl?: string | null;
}

export interface UpdateUserDto {
  name?: string;
  email?: string;
  googleSub?: string;
  roleId?: number;
  areaId?: string | null;
  avatarUrl?: string | null;
  isActive?: boolean;
}

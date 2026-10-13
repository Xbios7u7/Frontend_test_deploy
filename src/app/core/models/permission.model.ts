export interface Permission {
  id: number;
  key: string;
  name: string;
  description: string | null;
  module: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePermissionDto {
  key: string;
  name: string;
  description?: string | null;
  module: string;
}

export interface UpdatePermissionDto {
  key?: string;
  name?: string;
  description?: string | null;
  module?: string;
  isActive?: boolean;
}

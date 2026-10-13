export type ResourceType =
  | 'DOCUMENT'
  | 'FILE'
  | 'LINK'
  | 'IMAGE'
  | 'VIDEO'
  | 'SOFTWARE'
  | 'LICENSE'
  | 'EQUIPMENT'
  | 'OTHER';

export type ResourceStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';

export interface Resource {
  id: string;
  areaId: string;
  name: string;
  description: string | null;
  type: ResourceType;
  status: ResourceStatus;
  url: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateResourceDto {
  areaId: string;
  name: string;
  description?: string;
  type: ResourceType;
  url?: string;
  createdById: string;
}

export interface UpdateResourceDto {
  areaId?: string;
  name?: string;
  description?: string | null;
  type?: ResourceType;
  status?: ResourceStatus;
  url?: string | null;
}

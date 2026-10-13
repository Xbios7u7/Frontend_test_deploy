export interface Area {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAreaDto {
  name: string;
  description?: string | null;
}

export interface UpdateAreaDto {
  name?: string;
  description?: string | null;
  isActive?: boolean;
}

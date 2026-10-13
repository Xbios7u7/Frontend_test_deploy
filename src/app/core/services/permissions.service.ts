import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Permission, CreatePermissionDto, UpdatePermissionDto } from '../models';

@Injectable({ providedIn: 'root' })
export class PermissionsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/permissions`;

  findAll(): Observable<Permission[]> {
    return this.http.get<Permission[]>(this.apiUrl);
  }

  findById(id: number): Observable<Permission> {
    return this.http.get<Permission>(`${this.apiUrl}/${id}`);
  }

  create(data: CreatePermissionDto): Observable<Permission> {
    return this.http.post<Permission>(this.apiUrl, data);
  }

  update(id: number, data: UpdatePermissionDto): Observable<Permission> {
    return this.http.patch<Permission>(`${this.apiUrl}/${id}`, data);
  }

  remove(id: number): Observable<Permission> {
    return this.http.delete<Permission>(`${this.apiUrl}/${id}`);
  }
}

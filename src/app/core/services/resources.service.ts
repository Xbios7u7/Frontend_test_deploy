import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Resource, CreateResourceDto, UpdateResourceDto } from '../models';

@Injectable({ providedIn: 'root' })
export class ResourcesService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/resources`;

  findAll(): Observable<Resource[]> {
    return this.http.get<Resource[]>(this.apiUrl);
  }

  findById(id: string): Observable<Resource> {
    return this.http.get<Resource>(`${this.apiUrl}/${id}`);
  }

  create(data: CreateResourceDto): Observable<Resource> {
    return this.http.post<Resource>(this.apiUrl, data);
  }

  update(id: string, data: UpdateResourceDto): Observable<Resource> {
    return this.http.patch<Resource>(`${this.apiUrl}/${id}`, data);
  }

  remove(id: string): Observable<Resource> {
    return this.http.delete<Resource>(`${this.apiUrl}/${id}`);
  }
}

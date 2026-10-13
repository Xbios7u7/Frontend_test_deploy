import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Area, CreateAreaDto, UpdateAreaDto } from '../models';

@Injectable({ providedIn: 'root' })
export class AreasService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/areas`;

  findAll(): Observable<Area[]> {
    return this.http.get<Area[]>(this.apiUrl);
  }

  findById(id: string): Observable<Area> {
    return this.http.get<Area>(`${this.apiUrl}/${id}`);
  }

  create(data: CreateAreaDto): Observable<Area> {
    return this.http.post<Area>(this.apiUrl, data);
  }

  update(id: string, data: UpdateAreaDto): Observable<Area> {
    return this.http.patch<Area>(`${this.apiUrl}/${id}`, data);
  }

  remove(id: string): Observable<Area> {
    return this.http.delete<Area>(`${this.apiUrl}/${id}`);
  }
}

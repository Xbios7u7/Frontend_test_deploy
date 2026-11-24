import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AreasService } from './areas.service';
import { environment } from '../../../environments/environment';

describe('Core AreasService', () => {
  let service: AreasService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [AreasService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AreasService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should perform CRUD HTTP calls on /areas', () => {
    service.findAll().subscribe((areas) => expect(areas.length).toBe(1));
    const getReq = httpMock.expectOne(`${environment.apiUrl}/areas`);
    expect(getReq.request.method).toBe('GET');
    getReq.flush([{ id: 'a1', name: 'TI', isActive: true }]);

    service.create({ name: 'RRHH' } as any).subscribe();
    const postReq = httpMock.expectOne(`${environment.apiUrl}/areas`);
    expect(postReq.request.method).toBe('POST');
    postReq.flush({ id: 'a2', name: 'RRHH' });
  });
});


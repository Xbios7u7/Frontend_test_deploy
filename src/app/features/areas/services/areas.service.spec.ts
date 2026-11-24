import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AreasService } from './areas.service';
import { environment } from '../../../../environments/environment';

describe('Feature AreasService', () => {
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

  it('should list paginated areas with query params', () => {
    service.findAll({ page: 1, limit: 10, q: 'Innovación' }).subscribe((res) => {
      expect(res.data.length).toBe(1);
      expect(res.data[0].name).toBe('Innovación y Desarrollo');
    });

    const req = httpMock.expectOne((r) =>
      r.url === `${environment.apis.areas}/admin/areas` &&
      r.params.get('page') === '1' &&
      r.params.get('limit') === '10' &&
      r.params.get('q') === 'Innovación'
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      data: [{ id: 'area-1', name: 'Innovación y Desarrollo', description: null, isActive: true, createdAt: '', updatedAt: '' }],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });
});


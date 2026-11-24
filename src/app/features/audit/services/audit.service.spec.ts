import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuditService } from './audit.service';
import { environment } from '../../../../environments/environment';

describe('Feature AuditService', () => {
  let service: AuditService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [AuditService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuditService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should retrieve paginated audit logs with action filter', () => {
    service.findAll({ page: 1, limit: 20, action: 'data.created' }).subscribe((res) => {
      expect(res.data.length).toBe(1);
    });

    const req = httpMock.expectOne((r) =>
      r.url === `${environment.apis.audit}/admin/audit` &&
      r.params.get('action') === 'data.created'
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      data: [{ id: 'a1', userId: 'u1', action: 'data.created', entity: 'resources', entityId: 'r1', areaId: null, metadata: {}, createdAt: '' }],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it('should fetch single audit log by id', () => {
    service.findById('log-99').subscribe((log) => {
      expect(log.id).toBe('log-99');
    });

    const req = httpMock.expectOne(`${environment.apis.audit}/admin/audit/log-99`);
    expect(req.request.method).toBe('GET');
    req.flush({ id: 'log-99', action: 'auth.login.succeeded', entity: 'auth' });
  });
});


import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuditService } from './audit.service';
import { environment } from '../../../environments/environment';

describe('Core AuditService', () => {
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

  it('should retrieve audit logs and single log detail', () => {
    service.findAll().subscribe((logs) => expect(logs.length).toBe(1));
    const getReq = httpMock.expectOne(`${environment.apiUrl}/audit`);
    expect(getReq.request.method).toBe('GET');
    getReq.flush([{ id: 'log-1', action: 'RESOURCE_CREATED', entity: 'resources' }]);

    service.findById('log-1').subscribe((log) => expect(log.id).toBe('log-1'));
    const oneReq = httpMock.expectOne(`${environment.apiUrl}/audit/log-1`);
    expect(oneReq.request.method).toBe('GET');
    oneReq.flush({ id: 'log-1', action: 'RESOURCE_CREATED', entity: 'resources' });
  });
});


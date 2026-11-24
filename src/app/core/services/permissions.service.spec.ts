import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PermissionsService } from './permissions.service';
import { environment } from '../../../environments/environment';

describe('Core PermissionsService', () => {
  let service: PermissionsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PermissionsService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PermissionsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should fetch and manage permissions', () => {
    service.findAll().subscribe((perms) => expect(perms.length).toBe(1));
    const getReq = httpMock.expectOne(`${environment.apiUrl}/permissions`);
    expect(getReq.request.method).toBe('GET');
    getReq.flush([{ id: 1, key: 'RESOURCE_READ' }]);

    service.findById(1).subscribe((perm: any) => expect(perm.id).toBe(1));
    const getOneReq = httpMock.expectOne(`${environment.apiUrl}/permissions/1`);
    expect(getOneReq.request.method).toBe('GET');
    getOneReq.flush({ id: 1, key: 'RESOURCE_READ' });
  });
});


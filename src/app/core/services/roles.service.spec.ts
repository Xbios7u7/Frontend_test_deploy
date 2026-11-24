import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { RolesService } from './roles.service';
import { environment } from '../../../environments/environment';

describe('Core RolesService', () => {
  let service: RolesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [RolesService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(RolesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should fetch and create roles', () => {
    service.findAll().subscribe((roles) => expect(roles.length).toBe(2));
    const getReq = httpMock.expectOne(`${environment.apiUrl}/roles`);
    expect(getReq.request.method).toBe('GET');
    getReq.flush([{ id: 1, name: 'superadministrador' }, { id: 2, name: 'administrador' }]);

    service.create({ name: 'operador' } as any).subscribe();
    const postReq = httpMock.expectOne(`${environment.apiUrl}/roles`);
    expect(postReq.request.method).toBe('POST');
    postReq.flush({ id: 3, name: 'operador' });
  });
});


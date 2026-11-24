import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UsersService } from './users.service';
import { environment } from '../../../environments/environment';

describe('Core UsersService', () => {
  let service: UsersService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [UsersService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(UsersService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should fetch all users via GET', () => {
    service.findAll().subscribe((users) => {
      expect(users.length).toBe(1);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/users`);
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 'u1', name: 'Pieero', email: 'p@duoc.cl' }]);
  });

  it('should create, update and delete a user', () => {
    service.create({ name: 'Renato', email: 'r@duoc.cl', roleId: 1 } as any).subscribe();
    const postReq = httpMock.expectOne(`${environment.apiUrl}/users`);
    expect(postReq.request.method).toBe('POST');
    postReq.flush({ id: 'u2', name: 'Renato' });

    service.update('u2', { name: 'Renato Campos' } as any).subscribe();
    const patchReq = httpMock.expectOne(`${environment.apiUrl}/users/u2`);
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({ id: 'u2', name: 'Renato Campos' });

    service.remove('u2').subscribe();
    const delReq = httpMock.expectOne(`${environment.apiUrl}/users/u2`);
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({});
  });
});


import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UsersService } from './users.service';
import { environment } from '../../../../environments/environment';

describe('Feature UsersService', () => {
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

  it('should list paginated users with search and active filters', () => {
    service.findAll({ page: 1, limit: 15, q: 'Renato', isActive: true }).subscribe((res) => {
      expect(res.data.length).toBe(1);
      expect(res.data[0].email).toBe('ren.campos@duocuc.cl');
    });

    const req = httpMock.expectOne((r) =>
      r.url === `${environment.apis.users}/admin/users` &&
      r.params.get('page') === '1' &&
      r.params.get('limit') === '15' &&
      r.params.get('q') === 'Renato' &&
      r.params.get('isActive') === 'true'
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      data: [{ id: 'u-1', name: 'Renato', email: 'ren.campos@duocuc.cl', isActive: true }],
      total: 1,
      page: 1,
      limit: 15,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it('should fetch current user avatar via GET /users/me/avatar', () => {
    service.getMyAvatar().subscribe((res) => {
      expect(res.url).toContain('https://');
    });

    const req = httpMock.expectOne(`${environment.apis.users}/users/me/avatar`);
    expect(req.request.method).toBe('GET');
    req.flush({ url: 'https://s3.amazonaws.com/avatar.png', key: 'avatar.png' });
  });
});


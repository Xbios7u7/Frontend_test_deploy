import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ResourcesService } from './resources.service';
import { environment } from '../../../environments/environment';

describe('Core ResourcesService', () => {
  let service: ResourcesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ResourcesService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ResourcesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should fetch and create resources', () => {
    service.findAll().subscribe((res) => expect(res.length).toBe(1));
    const getReq = httpMock.expectOne(`${environment.apiUrl}/resources`);
    expect(getReq.request.method).toBe('GET');
    getReq.flush([{ id: 'r1', name: 'Manual SGAR', type: 'DOCUMENT', status: 'ACTIVE' }]);

    service.create({ name: 'Licencia IDE', type: 'LICENSE' } as any).subscribe();
    const postReq = httpMock.expectOne(`${environment.apiUrl}/resources`);
    expect(postReq.request.method).toBe('POST');
    postReq.flush({ id: 'r2', name: 'Licencia IDE' });
  });
});


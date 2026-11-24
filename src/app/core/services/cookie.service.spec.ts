import { TestBed } from '@angular/core/testing';
import { CookieService } from './cookie.service';

describe('CookieService', () => {
  let service: CookieService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CookieService],
    });
    service = TestBed.inject(CookieService);
    service.delete('test_cookie');
  });

  afterEach(() => {
    service.delete('test_cookie');
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should set, get, check and delete a cookie', () => {
    service.set('test_cookie', 'sgar_value', { expires: 1, secure: false, sameSite: 'Strict' });

    expect(service.check('test_cookie')).toBeTrue();
    expect(service.get('test_cookie')).toBe('sgar_value');
    expect(service.getAll()['test_cookie']).toBe('sgar_value');

    service.delete('test_cookie');
    expect(service.check('test_cookie')).toBeFalse();
    expect(service.get('test_cookie')).toBeNull();
  });
});


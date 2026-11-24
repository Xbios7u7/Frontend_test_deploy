import { TestBed } from '@angular/core/testing';
import { ApiGatewayService } from './api-gateway.service';
import { environment } from '../../../environments/environment';

describe('ApiGatewayService', () => {
  let service: ApiGatewayService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ApiGatewayService],
    });
    service = TestBed.inject(ApiGatewayService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should resolve service URL using environment configuration', () => {
    const resolved = service.resolveUrl('users', '/profile');
    expect(resolved).toContain(environment.apis.users);
    expect(resolved.endsWith('/profile')).toBeTrue();
  });

  it('should generate a valid UUID v4 correlation ID', () => {
    const correlationId = service.generateCorrelationId();
    expect(correlationId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  });

  it('should return gateway headers object', () => {
    const headers = service.getGatewayHeaders();
    expect(headers).toBeDefined();
    expect(typeof headers).toBe('object');
  });
});


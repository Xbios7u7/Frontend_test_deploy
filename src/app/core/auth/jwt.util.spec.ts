import { decodeJwt, isTokenExpired, getTokenExpirationDate } from './jwt.util';

function createMockJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${body}.mock-signature`;
}

describe('jwt.util', () => {
  it('should decode a valid JWT payload', () => {
    const token = createMockJwt({ sub: 'user-123', email: 'test@duoc.cl', exp: Math.floor(Date.now() / 1000) + 3600 });
    const decoded = decodeJwt(token);

    expect(decoded).toBeTruthy();
    expect(decoded?.sub).toBe('user-123');
    expect(decoded?.email).toBe('test@duoc.cl');
  });

  it('should return null for malformed or empty tokens', () => {
    expect(decodeJwt(null)).toBeNull();
    expect(decodeJwt('')).toBeNull();
    expect(decodeJwt('invalid.token')).toBeNull();
  });

  it('should detect expired and valid tokens accurately', () => {
    const expiredToken = createMockJwt({ exp: Math.floor(Date.now() / 1000) - 60 });
    const validToken = createMockJwt({ exp: Math.floor(Date.now() / 1000) + 3600 });
    const noExpToken = createMockJwt({ sub: 'user-no-exp' });

    expect(isTokenExpired(expiredToken)).toBeTrue();
    expect(isTokenExpired(validToken)).toBeFalse();
    expect(isTokenExpired(noExpToken)).toBeTrue();
  });

  it('should return expiration Date when exp claim exists', () => {
    const expSeconds = Math.floor(Date.now() / 1000) + 1200;
    const token = createMockJwt({ exp: expSeconds });

    const expDate = getTokenExpirationDate(token);
    expect(expDate).toEqual(new Date(expSeconds * 1000));
    expect(getTokenExpirationDate('invalid')).toBeNull();
  });
});


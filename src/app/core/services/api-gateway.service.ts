import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface ApiGatewayConfig {
  enabled: boolean;
  baseUrl: string;
  timeoutMs?: number;
  apiKey?: string;
}

/**
 * Servicio centralizador para la integración con API Gateway.
 * Permite enrutar las peticiones de los microservicios a través de una pasarela unificada
 * (AWS API Gateway o Proxy centralizado), gestionar correlación y metadatos de request.
 */
@Injectable({ providedIn: 'root' })
export class ApiGatewayService {
  private readonly isGatewayEnabled = Boolean((environment as any).apiGateway?.enabled);
  private readonly gatewayBaseUrl = (environment as any).apiGateway?.baseUrl || '';

  /**
   * Resuelve el endpoint final de un servicio dado.
   * Si API Gateway está activado, redirige a través de la URL base del Gateway.
   * De lo contrario, utiliza el endpoint relativo configurado (ej: /api/auth).
   */
  resolveUrl(serviceKey: keyof typeof environment.apis | string, path = ''): string {
    const cleanPath = path.startsWith('/') ? path : (path ? `/${path}` : '');

    if (this.isGatewayEnabled && this.gatewayBaseUrl) {
      // Normalizar base url
      const base = this.gatewayBaseUrl.endsWith('/')
        ? this.gatewayBaseUrl.slice(0, -1)
        : this.gatewayBaseUrl;

      // El serviceKey puede ser 'auth', 'users', etc.
      const serviceName = serviceKey.replace(/^\/?api\//, '').replace(/^\//, '');
      return `${base}/${serviceName}${cleanPath}`;
    }

    // Ruta por defecto configurada en environment
    const apisRecord = environment.apis as Record<string, string>;
    const defaultEndpoint = apisRecord[serviceKey] || `/api/${serviceKey}`;
    return `${defaultEndpoint}${cleanPath}`;
  }

  /**
   * Genera un ID de correlación único para trazabilidad distribuida en el API Gateway y microservicios.
   */
  generateCorrelationId(): string {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return `req-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Genera las cabeceras estándar para comunicarse con API Gateway.
   * Solo inyecta cabeceras personalizadas si el Gateway está habilitado, para evitar rechazos de CORS preflight.
   */
  getGatewayHeaders(): Record<string, string> {
    if (!this.isGatewayEnabled) {
      return {};
    }

    const headers: Record<string, string> = {
      'X-Client-Platform': 'web-sgar',
      'X-Client-Version': '1.0.0',
      'X-Correlation-Id': this.generateCorrelationId(),
    };

    const apiKey = (environment as any).apiGateway?.apiKey;
    if (apiKey) {
      headers['X-Api-Key'] = apiKey;
    }

    return headers;
  }
}

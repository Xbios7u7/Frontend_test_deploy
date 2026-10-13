export const environment = {
  production: false,
  googleClientId: 'YOUR_GOOGLE_CLIENT_ID',

  // Configuración de API Gateway (AWS API Gateway o Gateway Proxy)
  apiGateway: {
    enabled: false, // En desarrollo local se usa el proxy de Angular hacia microservicios
    baseUrl: 'http://localhost:8080/api',
    timeoutMs: 15000,
  },

  // En desarrollo se usan rutas relativas con el proxy de Angular para evitar errores de CORS
  apis: {
    auth:        '/api/auth',
    roles:       '/api/roles',
    permissions: '/api/permissions',
    resources:   '/api/resources',
    areas:       '/api/areas',
    users:       '/api/users',
    audit:       '/api/audit',
  },

  // Mantener compatibilidad con código existente
  apiUrl: '/api/auth',
};

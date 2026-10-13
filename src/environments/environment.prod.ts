export const environment = {
  production: true,
  googleClientId: 'YOUR_GOOGLE_CLIENT_ID',

  // Configuración de API Gateway unificado en AWS
  apiGateway: {
    enabled: true,
    baseUrl: '/api', // Enrutado centralizado a través de AWS API Gateway
    timeoutMs: 20000,
  },

  apis: {
    auth:        '/api/auth',
    roles:       '/api/roles',
    permissions: '/api/permissions',
    resources:   '/api/resources',
    areas:       '/api/areas',
    users:       '/api/users',
    audit:       '/api/audit',
  },

  apiUrl: '/api/auth',
};


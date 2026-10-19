export const environment = {
  production: true,
  googleClientId: '1078493176490-i3jbjsjqp1g3p53dpl5q7kjt38vlcbkq.apps.googleusercontent.com',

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


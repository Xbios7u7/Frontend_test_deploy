# SGAR — Informe Técnico de Arquitectura, Seguridad y Servicios AWS

> **Proyecto:** SGAR (Sistema de Gestión y Administración de Recursos)  
> **Plataforma:** Frontend Angular 19 + Backend de Microservicios NestJS  
> **Infraestructura Cloud:** Amazon Web Services (AWS EC2, S3), Docker, Nginx, PostgreSQL, RabbitMQ y Apache Kafka  
> **Fecha:** Octubre 2026  

---

## Índice

1. [Visión General de la Arquitectura](#visión-general-de-la-arquitectura)
2. [Requerimiento 1: Autenticación Desacoplada](#1-autenticación-desacoplada)
3. [Requerimiento 2: Aspectos de Seguridad (JWT y Token en Cookie Segura)](#2-aspectos-de-seguridad-jwt-y-token-en-cookie-segura)
4. [Requerimiento 3: API Gateway y Enrutamiento en AWS](#3-api-gateway-y-enrutamiento-en-aws)
5. [Requerimiento 4: Gestión de Usuarios, Roles y Uso de Guards](#4-gestión-de-usuarios-roles-y-uso-de-guards)
6. [Requerimiento 5: Endpoints del Backend y Seguridad por Rol](#5-endpoints-del-backend-y-seguridad-por-rol)
7. [Requerimiento 6: Utilización de Broker para Eventos Asíncronos](#6-utilización-de-broker-para-eventos-asíncronos)
8. [Infraestructura AWS, Almacenamiento S3 y Optimizaciones](#7-infraestructura-aws-almacenamiento-s3-y-optimizaciones)
9. [Historial de Mejoras y Arreglos Implementados](#8-historial-de-mejoras-y-arreglos-implementados)

---

## Visión General de la Arquitectura

El sistema **SGAR** está diseñado bajo el patrón de **microservicios desacoplados** para alta escalabilidad, seguridad por capas y aislamiento de responsabilidades:

```mermaid
flowchart TD
    subgraph Cliente["Cliente Web"]
        Browser["Navegador (Angular 19 SPA)"]
    end

    subgraph AWS_Frontend["AWS EC2 - Frontend (3.220.77.70)"]
        Nginx["Nginx Reverse Proxy & Static Web Server\n(HTTPS sgarproject.duckdns.org)"]
    end

    subgraph AWS_Backend["AWS EC2 - Backend Microservices (34.205.153.192)"]
        subgraph Microservicios["Contenedores Docker"]
            Auth["auth-service :3000"]
            Roles["roles-service :3001"]
            Perms["permissions-service :3002"]
            Res["resources-service :3003"]
            Areas["areas-service :3004"]
            Users["users-service :3005"]
            Audit["audit-service :3006"]
        end

        subgraph EventBrokers["Brokers de Mensajería"]
            RabbitMQ["RabbitMQ (RPC / Eventos Internos)"]
            Kafka["Apache Kafka (Streaming de Auditoría)"]
        end
    end

    subgraph CloudStorage["Almacenamiento Cloud"]
        Postgres["PostgreSQL Database (Neon Cloud)"]
        S3["AWS S3 Bucket (Imágenes, Avatares, Archivos)"]
    end

    Browser -->|HTTPS 443| Nginx
    Nginx -->|Reverse Proxy / APIs| Microservicios
    Auth <-->|Broker RPC / Eventos| RabbitMQ
    Microservicios <-->|Outbox / Audit Events| Kafka
    Audit -->|Consume Eventos| Kafka
    Microservicios -->|Pool Transaccional| Postgres
    Res -->|Upload / Delete Cascade| S3
    Users -->|Avatar Storage / S3 Delete| S3
```

---

## 1. Autenticación Desacoplada

La autenticación está delegada por completo a un microservicio autónomo: **`auth-service`** (puerto `3000`), garantizando que la lógica de emisión de credenciales, validación criptográfica y ciclo de vida de sesiones esté totalmente aislada del resto del sistema.

### Características Principales:
- **Federación con Google Identity Services (OAuth 2.0):**  
  El frontend recibe el `idToken` criptográfico del flujo OAuth de Google y lo envía a `POST /auth/google`. El backend valida su autenticidad directamente contra los certificados públicos de Google (`GoogleTokenService`), asegurando que la cuenta pertenezca al usuario real sin manejar contraseñas en texto plano.
- **Auto-Aprovisionamiento Controlado:**  
  Si el correo no existe en el sistema, `auth-service` valida las políticas de registro y asigna el rol base predeterminado de manera atómica dentro de una transacción SQL.
- **Desacoplamiento de Base de Datos para el Frontend:**  
  El frontend jamás tiene acceso a credenciales de base de datos ni a secretos internos. Solo interactúa con contratos HTTP normalizados (`/auth/google`, `/auth/me`, `/auth/refresh`, `/auth/logout`).
- **Persistencia y Control de Sesiones Múltiples:**  
  Cada inicio de sesión genera un registro en la tabla `user_sessions` con dirección IP, User-Agent, fecha de expiración y un `refresh_token` hasheado criptográficamente. Permite visualizar sesiones concurrentes y revocar sesiones remotas (`POST /auth/logout-all` o `DELETE /auth/sessions/:sessionId`).

---

## 2. Aspectos de Seguridad: JWT y Token en Cookie Segura

La seguridad de las comunicaciones y la persistencia de sesión combinan **JSON Web Tokens (JWT)** con políticas avanzadas de protección web:

```
+--------------------------------------------------------------------------------+
|                             POLÍTICA DE TOKENS                                 |
+--------------------+-----------------------------------------------------------+
| Access Token (JWT) | Duración corta (15 min - 1 hora). Contiene claims:        |
|                    | - sub (UUID del usuario)                                  |
|                    | - sid (UUID de la sesión en base de datos)                |
|                    | - token_use ("access")                                    |
|                    | - exp, iat (sellos de tiempo criptográficos)              |
+--------------------+-----------------------------------------------------------+
| Cookies Seguras    | Almacenado en cookies 'auth_token' y 'sgar_token':        |
|                    | - SameSite=Strict (inmune a ataques CSRF)                 |
|                    | - Secure (solo se transmite sobre HTTPS/TLS)              |
|                    | - Path=/ (disponible en toda la aplicación)               |
+--------------------+-----------------------------------------------------------+
| Refresh Token      | Token opaco aleatorio (32 bytes hex) almacenado mediante  |
|                    | hash SHA-256 en base de datos con rotación obligatoria.    |
+--------------------+-----------------------------------------------------------+
```

### Implementación en el Frontend (Angular):
1. **Interceptor HTTP Centralizado (`AuthInterceptor`):**  
   Intercepta todas las solicitudes hacia los microservicios e inyecta la cabecera:
   ```http
   Authorization: Bearer <accessToken>
   ```
2. **Guardián de Expiración (`jwt.util.ts`):**  
   Antes de permitir la navegación o refrescar la pantalla, el cliente verifica `isTokenExpired(token)`. Si el token expiró, purga automáticamente las cookies y el almacenamiento local, redirigiendo a `/login` sin dejar estados inconsistentes.
3. **Mecanismo Anti-Tampering:**  
   Si se manipula el token en el cliente, la verificación criptográfica del backend falla inmediatamente y responde con `401 Unauthorized`.

---

## 3. API Gateway y Enrutamiento en AWS

En la infraestructura de producción en AWS, **Nginx** opera como **API Gateway** y terminador SSL/TLS:

### Configuración de Enrutamiento y Dominios:
- **Dominio Público:** `https://sgarproject.duckdns.org`
- **Frontend Host:** Instancia AWS EC2 `3.220.77.70` (Nginx + Angular Build estático en `/var/www/frontend`).
- **Backend Host:** Instancia AWS EC2 `34.205.153.192` (Docker Compose con microservicios en red privada).

```
[ Petición Cliente ] ---> [ Nginx Gateway (HTTPS :443) ]
                                |
        +-----------------------+-----------------------+
        | /                     --> /var/www/frontend (Angular SPA)
        | /auth/*               --> http://34.205.153.192:3000
        | /roles/*, /admin/roles --> http://34.205.153.192:3001
        | /permissions/*        --> http://34.205.153.192:3002
        | /resources/*, /area-* --> http://34.205.153.192:3003
        | /areas/*, /admin/areas --> http://34.205.153.192:3004
        | /users/*, /admin/users --> http://34.205.153.192:3005
        | /audit/*, /admin/audit --> http://34.205.153.192:3006
```

### Políticas de CORS (Cross-Origin Resource Sharing):
El backend y S3 implementan políticas de cabeceras seguras:
- Métodos permitidos: `GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD`.
- Cabeceras permitidas: `Authorization, Content-Type, Accept, Origin, X-Requested-With`.
- Cabeceras expuestas: `ETag, Content-Disposition, Content-Length`.
- Soporte de credenciales para cookies `SameSite`.

---

## 4. Gestión de Usuarios, Roles y Uso de Guards

El control de acceso sigue una estrategia de **RBAC (Role-Based Access Control) multi-nivel** tanto en el cliente como en el servidor.

### Jerarquía de Roles del Sistema:

| Rol | Alcance | Descripción |
| :--- | :--- | :--- |
| **`superadministrador`** | Global (Toda la plataforma) | Control total de áreas, roles, permisos globales, usuarios de toda la organización, recursos y auditoría completa. |
| **`administrador`** *(Admin de Área)* | Departamental (Su área asignada) | Gestiona los usuarios, recursos y auditoría **únicamente** de su departamento asignado (ej. *Finanzas*, *TI*, *RRHH*). |
| **`usuario normal`** *(Operador / Regular)* | Operativo (Su área asignada) | Carga, visualización y gestión de inventario y recursos dentro de su área asignada. |
| **`Auditor`** | Fiscalización | Consulta de logs y eventos de auditoría del sistema. |

### Implementación de Guards en Angular (Frontend):
- **`AuthGuard` (`auth.guard.ts`):**  
  Valida que exista un JWT válido y no expirado en las cookies/almacenamiento antes de dar acceso a cualquier ruta privada (`/dashboard`, `/users`, `/resources`, etc.).
- **`RoleGuard` (`role.guard.ts`):**  
  Inspecciona el rol canónico del perfil del usuario contra la lista de roles permitidos en la metadata de la ruta (`data: { roles: ['superadministrador'] }`). Si un usuario de menor jerarquía intenta ingresar por URL a una sección no autorizada, lo redirige de inmediato a `/dashboard` mostrando una advertencia.
- **`PublicGuard` (`public.guard.ts`):**  
  Impide que usuarios ya autenticados vuelvan a la pantalla de `/login`, enviándolos directamente al dashboard.

### Implementación de Guards en NestJS (Backend):
- **`AuthSessionGuard`:** Extrae el token Bearer, valida su vigencia criptográfica y comprueba en base de datos que la sesión del usuario no haya sido revocada.
- **`SuperadminGuard`:** Valida que `user.role === 'superadministrador'`. De lo contrario, lanza `403 Forbidden`.
- **`AreaAdminGuard`:** Valida en una sola consulta transaccional que:
  1. El usuario pertenezca al área solicitada (`users.area_id = areas.id`).
  2. Su rol sea exactamente `administrador`.
  3. El rol tenga un permiso cuyo atributo `module` coincida exactamente con el nombre del área.
- **`AreaUserGuard`:** Garantiza que el usuario con rol `usuario normal` solo opere sobre recursos vinculados a su departamento.

---

## 5. Endpoints del Backend y Seguridad por Rol

Todos los microservicios cuentan con endpoints completamente implementados, documentados y protegidos por rol:

### 1. Servicio de Autenticación (`auth-service` - Puerto 3000)
- `POST /auth/google` — Autenticación con Google OAuth (Público, Rate Limited).
- `POST /auth/refresh` — Rotación de tokens de acceso (Público con Refresh Token).
- `GET /auth/me` — Perfil completo, permisos y área del usuario (Autenticado).
- `GET /auth/sessions` — Lista de sesiones activas del usuario (Autenticado).
- `POST /auth/logout` — Cierre de sesión y revocación del token actual (Autenticado).
- `POST /auth/logout-all` — Cierre de todas las sesiones activas (Autenticado).
- `DELETE /auth/sessions/:sessionId` — Revocación de sesión específica (Autenticado).

### 2. Gestión Global Super Administrador (Puertos 3001 a 3006)
- **Roles (`3001`):** `GET /admin/roles`, `POST /admin/roles`, `GET /admin/roles/:id`, `PATCH /admin/roles/:id`, `DELETE /admin/roles/:id`.
- **Permisos (`3002`):** `GET /admin/permissions`, `POST /admin/permissions`, `PATCH /admin/permissions/:id`, `DELETE /admin/permissions/:id`.
- **Áreas (`3004`):** `GET /admin/areas`, `POST /admin/areas`, `PATCH /admin/areas/:id`, `DELETE /admin/areas/:id`.
- **Usuarios (`3005`):** `GET /admin/users`, `POST /admin/users`, `PATCH /admin/users/:id`, `DELETE /admin/users/:id`.
- **Recursos (`3003`):** `GET /admin/resources`, `POST /admin/resources`, `PATCH /admin/resources/:id`, `DELETE /admin/resources/:id`.
- **Auditoría (`3006`):** `GET /admin/audit`, `GET /admin/audit/:id`.

### 3. Gestión Departamental (Administrador de Área)
- **Usuarios del Área (`3005`):**  
  `GET /area-admin/areas/:area/users`, `POST /area-admin/areas/:area/users`, `GET /area-admin/areas/:area/users/:id`, `PATCH /area-admin/areas/:area/users/:id`, `DELETE /area-admin/areas/:area/users/:id`.
- **Recursos del Área (`3003`):**  
  `GET /area-admin/areas/:area/resources`, `POST /area-admin/areas/:area/resources`, `PATCH /area-admin/areas/:area/resources/:id`, `DELETE /area-admin/areas/:area/resources/:id`.
- **Auditoría del Área (`3006`):**  
  `GET /area-admin/areas/:area/audit`.
- **Multimedia del Área:**  
  `POST|GET|DELETE /area-admin/areas/:area/users/:id/avatar`  
  `POST|GET|DELETE /area-admin/areas/:area/resources/:id/image`

### 4. Operaciones de Usuario de Área (`usuario normal`)
- **Recursos Propios (`3003`):**  
  `GET /area-user/areas/:area/resources`, `POST /area-user/areas/:area/resources`, `GET /area-user/areas/:area/resources/:id`, `PATCH /area-user/areas/:area/resources/:id`, `DELETE /area-user/areas/:area/resources/:id`.
- **Archivos y Portada:**  
  `POST|GET|DELETE /area-user/areas/:area/resources/:id/image`  
  `POST|GET|DELETE /area-user/areas/:area/resources/:id` *(descarga/subida binaria de adjuntos)*.
- **Avatar Personal (`3005`):**  
  `GET|POST|PUT|DELETE /users/me/avatar`.

---

## 6. Utilización de Broker para Eventos Asíncronos

Para desacoplar la carga operativa y evitar bloqueos en las peticiones HTTP, el backend implementa una arquitectura orientada a eventos con **RabbitMQ** y **Apache Kafka**:

### Patrón Transaccional Outbox
Para evitar el problema de "doble escritura" (guardar en base de datos pero que falle el envío al broker), se utiliza una tabla outbox (`auth_outbox` y `application_outbox`):
1. Cuando ocurre un evento de negocio (ej. `auth.user.registered`, `users.created`, `resources.deleted`), el evento se inserta en la tabla `outbox` **dentro de la misma transacción SQL**.
2. Un publicador en segundo plano lee los registros pendientes de la outbox y los emite al broker correspondiente con garantía de entrega *at-least-once*.

### Distribución de Responsabilidades entre Brokers:
- **RabbitMQ (RPC y Comunicación Inter-Servicios):**  
  Maneja llamadas rápidas entre microservicios (por ejemplo, validación de permisos en tiempo real o sincronización entre `users-service` y `auth-service` sin exponer puertos HTTP públicamente).
- **Apache Kafka (Auditoría y Streaming de Eventos):**  
  Todos los cambios en roles, áreas, recursos y accesos generan mensajes en tópicos de Kafka (`audit-service` actúa como consumidor principal, guardando el log histórico sin ralentizar al usuario que ejecuta la acción).

---

## 7. Infraestructura AWS, Almacenamiento S3 y Optimizaciones

### 1. Amazon S3 (Simple Storage Service)
- **Estructura de Almacenamiento en S3:**
  - `media/users/<userId>/avatar.jpg` — Avatares de perfil.
  - `media/resources/<resourceId>/cover.jpg` — Imágenes de portada de recursos.
  - `files/resources/<resourceId>/<filename>` — Archivos binarios adjuntos (PDFs, manuales, software, etc.).
- **Políticas de Privacidad y CORS:**  
  El bucket está configurado para acceso seguro, permitiendo únicamente solicitudes autorizadas mediante credenciales IAM y prefirmadas.
- **Eliminación en Cascada Automatizada:**  
  Al invocar la eliminación de un usuario o recurso en la base de datos, el backend primero ejecuta un `DeleteObjectCommand` hacia el bucket de AWS S3 para remover todos los binarios asociados, evitando costos por objetos huérfanos.

### 2. Compresión de Imágenes en Cliente (Canvas HTML5)
Para prevenir el error `HTTP 413 (Payload Too Large)` en Nginx sin sobrecargar la red de subida hacia AWS EC2, se implementó en `image-compress.util.ts`:
- Redimensionamiento automático a resolución estándar de **512×512 píxeles**.
- Compresión JPEG adaptativa (calidad 0.85).
- Reducción del peso de avatares de **3–8 MB a menos de ~50 KB**, acelerando la carga y reduciendo el consumo de ancho de banda.

---

## 8. Historial de Mejoras y Arreglos Implementados

A continuación se resumen las soluciones técnicas desplegadas en los últimos ciclos:

1. **Eliminación en Cascada en AWS S3:**  
   Implementado en `users-service` y `resources-service` para limpiar avatares, imágenes de portada y archivos adjuntos de S3 antes de eliminar las filas en PostgreSQL.
2. **Corrección de Error HTTP 413 (Payload Too Large):**  
   Implementada compresión cliente en Angular mediante Canvas antes de enviar el multipart a la API.
3. **Mapeo Visual de Roles y Nombres Legibles:**  
   Reemplazados los identificadores numéricos (`Rol 3`, `Rol 4`) por etiquetas de diseño distintivas (`ADMINISTRADOR`, `ADMINISTRADOR DE ÁREA`, `OPERADOR`, etc.) en la tabla de usuarios.
4. **Visualización Dinámica del Área del Usuario:**  
   Se agregó en el Frontend (`area-map.util.ts`, `auth.service.ts`, `dashboard.component.ts`, `main-layout.component.ts`) la resolución y despliegue del nombre legible del área (`Tecnología e Información (TI)`, `Recursos Humanos`, `Finanzas y Contabilidad`, etc.) en el título del Dashboard, badge en cabecera y tarjeta de perfil para todos los usuarios desde `area_admin` hacia abajo, excluyendo al Super Administrador conforme a los requerimientos.
5. **Backend `auth-service` con `LEFT JOIN areas`:**  
   Actualizado el repositorio de autenticación para suministrar el objeto `{ id, name }` del área directamente en la respuesta de `/auth/me`.

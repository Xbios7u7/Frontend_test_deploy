# Plan de Implantación

**Proyecto:** SGAR — Sistema de Gestión y Administración de Recursos  
**Plataforma:** Frontend Angular 19 SPA + Backend de Microservicios NestJS sobre AWS Cloud  
**Fecha:** Noviembre 2026  

---

## Control de Versiones

| Versión | Autor | Descripción |
| :--- | :--- | :--- |
| **1.0** | Equipo de Desarrollo SGAR | Creación inicial de la plantilla base del Plan de Implantación. |
| **1.1** | Equipo de Arquitectura & Cloud SGAR | Aprovisionamiento de infraestructura AWS EC2, S3, PostgreSQL (Neon) y contenedorización Docker de los 7 microservicios. |
| **2.0** | Equipo de Desarrollo SGAR | Integración completa del Plan de Implantación en AWS (Fase 2B): API Gateway con Nginx + SSL (`sgarproject.duckdns.org`), autenticación desacoplada OAuth 2.0 + JWT en Cookies seguras, mensajería asíncrona RabbitMQ/Kafka, eliminación en cascada S3 y puesta en producción. |

---

## Contenido

1. [Introducción](#1-introducción)
2. [Definición de objetivos del plan de implantación](#2-definición-de-objetivos-del-plan-de-implantación)
   - [2.1. Objetivo General](#21-objetivo-general)
   - [2.2. Objetivos Específicos](#22-objetivos-específicos)
3. [Definición de actividades del plan de implantación](#3-definición-de-actividades-del-plan-de-implantación)
   - [3.1. Actividades](#31-actividades)
   - [3.2. Contratación del Personal del Proyecto](#32-contratación-del-personal-del-proyecto)
   - [3.3. Difusión de Propuesta en la Empresa](#33-difusión-de-propuesta-en-la-empresa)
   - [3.4. Adquisición de Equipo y materiales](#34-adquisición-de-equipo-y-materiales)
   - [3.5. Capacitación](#35-capacitación)
   - [3.6. Entrega Preliminar De Modelo](#36-entrega-preliminar-de-modelo)
   - [3.7. Prueba Preliminar](#37-prueba-preliminar)
   - [3.8. Retroalimentación de las Pruebas Preliminares](#38-retroalimentación-de-las-pruebas-preliminares)
   - [3.9. Liberación de Recursos y Entrega del Proyecto](#39-liberación-de-recursos-y-entrega-del-proyecto)
4. [Programación de Actividades del Plan de Implantación](#4-programación-de-actividades-del-plan-de-implantación)
   - [4.1. Cuadro de Actividades del Plan de Implantación, para el sistema](#41-cuadro-de-actividades-del-plan-de-implantación-para-el-sistema)
   - [4.2. Cronograma de Actividades](#42-cronograma-de-actividades)
   - [4.3. Matriz de Responsabilidad](#43-matriz-de-responsabilidad)
   - [4.4. Análisis de riesgos](#44-análisis-de-riesgos)
   - [4.5. Plan de contingencia](#45-plan-de-contingencia)
5. [Método de implantación](#5-método-de-implantación)
6. [Elaboración de documentación técnica de apoyo](#6-elaboración-de-documentación-técnica-de-apoyo)
7. [Formulación del programa para la capacitación](#7-formulación-del-programa-para-la-capacitación)
   - [7.1. Tiempo](#71-tiempo)
   - [7.2. Encargados y Facilitadores](#72-encargados-y-facilitadores)
   - [7.3. Material y Equipo](#73-material-y-equipo)
   - [7.4. Grupos de Trabajo](#74-grupos-de-trabajo)
   - [7.5. Temática](#75-temática)
   - [7.6. Plan de evaluación](#76-plan-de-evaluación)
8. [Determinación de las necesidades de recursos para la implantación](#8-determinación-de-las-necesidades-de-recursos-para-la-implantación)
   - [8.1. Recurso Humano](#81-recurso-humano)
   - [8.2. Recurso material y tecnológico](#82-recurso-material-y-tecnológico)

---

## 1. Introducción

El presente **Plan de Implantación** establece la hoja de ruta técnica, operativa y organizacional para el despliegue y puesta en marcha en producción del **Sistema de Gestión y Administración de Recursos (SGAR)** sobre la infraestructura en la nube de **Amazon Web Services (AWS)**.

El proyecto **SGAR** responde a la necesidad de centralizar, asegurar y auditar la administración de recursos departamentales, usuarios, roles y permisos mediante una arquitectura moderna de **microservicios desacoplados**. La solución implantada separa el cliente web (**Frontend Angular 19 SPA**, desplegado en una instancia AWS EC2 dedicada con Nginx y certificado SSL/TLS bajo el dominio `https://sgarproject.duckdns.org`) del núcleo transaccional (**Backend de 7 microservicios en NestJS**, orquestados con Docker Compose en una instancia AWS EC2 independiente), integrando almacenamiento de objetos en **Amazon S3**, persistencia relacional en **PostgreSQL (Neon Cloud)** y comunicación asíncrona de eventos mediante **RabbitMQ** y **Apache Kafka**.

Este documento detalla los objetivos, fases de preparación, aprovisionamiento cloud, pruebas preliminares, correcciones aplicadas durante la puesta en marcha, gestión de riesgos, planes de contingencia (rollback) y el programa de capacitación por roles (`superadministrador`, `administrador` de área, `usuario normal`/operador y `Auditor`) necesarios para garantizar una transición fluida hacia la operación productiva.

---

## 2. Definición de objetivos del plan de implantación

### 2.1. Objetivo General

Planificar, ejecutar y controlar la implantación integral del **Sistema de Gestión y Administración de Recursos (SGAR)** en la infraestructura cloud de **Amazon Web Services (AWS)**, garantizando la alta disponibilidad de los microservicios, la seguridad de extremo a extremo mediante autenticación desacoplada OAuth 2.0 y JWT, el almacenamiento íntegro de activos digitales en AWS S3 y la correcta adopción del sistema por parte de todos los perfiles de usuario de la organización.

### 2.2. Objetivos Específicos

1. **Aprovisionar y asegurar la infraestructura en AWS:** Configurar las instancias EC2 de Frontend (`3.220.77.70`) y Backend (`34.205.153.192`), grupos de seguridad (Security Groups), bucket privado en Amazon S3 con políticas CORS y conexión transaccional hacia PostgreSQL.
2. **Desplegar el API Gateway y terminación SSL/TLS:** Configurar Nginx como servidor web estático y Reverse Proxy unificado bajo HTTPS (`https://sgarproject.duckdns.org`), enrutando de forma segura el tráfico hacia los 7 microservicios (`auth`, `roles`, `permissions`, `resources`, `areas`, `users` y `audit`).
3. **Orquestar la arquitectura de microservicios y brokers de eventos:** Levantar y validar los contenedores Docker del backend junto con **RabbitMQ** (RPC inter-servicios) y **Apache Kafka** (streaming de eventos de auditoría con patrón *Transactional Outbox*).
4. **Implementar y verificar el modelo de seguridad RBAC y sesiones:** Asegurar el flujo de autenticación desacoplada con Google Identity Services (OAuth 2.0), emisión de JWT en cookies seguras (`SameSite=Strict`, `Secure`) y aplicación de Guards por rol y área tanto en Angular como en NestJS.
5. **Ejecutar pruebas preliminares y optimizaciones en producción:** Validar la carga y eliminación en cascada de archivos/avatares en AWS S3, compresión de imágenes en cliente para evitar errores `HTTP 413`, y visualización contextual del área asignada en el Dashboard.
6. **Capacitar a los usuarios finales y equipo técnico:** Ejecutar el plan de formación segmentado para Superadministradores, Administradores de Área, Operadores y Auditores, entregando la documentación técnica de respaldo para la marcha blanca.

---

## 3. Definición de actividades del plan de implantación

### 3.1. Actividades

Esta etapa de planificación constituye el punto de partida de la puesta en producción de **SGAR**, definiendo la secuencia lógica de actividades técnicas y administrativas que abarcan desde la conformación del equipo responsable y el aprovisionamiento de recursos en AWS, hasta las pruebas integrales de aceptación, ajustes de rendimiento/seguridad y liberación final del sistema.

### 3.2. Contratación del Personal del Proyecto

Se define y asigna formalmente al **Administrador del Modelo / Jefe de Proyecto Cloud** y al equipo técnico de implantación, quienes tienen la responsabilidad de planificar, ejecutar y monitorear el despliegue:
- **Administrador del Modelo (Líder de Proyecto):** Encargado de coordinar las ventanas de despliegue, validar los entregables de cada fase y autorizar el paso a producción.
- **Ingeniero de Arquitectura Cloud & DevOps (AWS):** Responsable del aprovisionamiento de instancias EC2, configuración de redes, Security Groups, políticas IAM/CORS en AWS S3, Docker Compose y Nginx API Gateway.
- **Ingenieros de Software Full-Stack (NestJS / Angular):** Encargados de la compilación de artefactos (`backend-auth-local-app:dev` y bundle de producción Angular), migraciones Drizzle ORM en PostgreSQL y resolución de incidencias en pruebas preliminares.
- **Especialista de Seguridad y QA:** Responsable de auditar los flujos OAuth 2.0, cookies JWT, Guards RBAC multi-tenant por área y trazabilidad de eventos en Kafka/RabbitMQ.

### 3.3. Difusión de Propuesta en la Empresa

Esta actividad consiste en socializar y concientizar al personal de las distintas áreas departamentales (*Tecnología e Información (TI)*, *Recursos Humanos*, *Finanzas y Contabilidad*, *Operaciones y Logística*, *Auditoría y Control Interno*, *Innovación y Desarrollo*) sobre las ventajas operativas de **SGAR**:
- Presentación del nuevo esquema de acceso único mediante cuenta institucional vinculada a **Google OAuth 2.0**.
- Explicación del modelo de aislamiento por departamento (donde cada Administrador de Área y Operador gestiona exclusivamente los usuarios y recursos pertenecientes a su área).
- Concientización sobre las políticas de seguridad informática, trazabilidad automática en el módulo de auditoría y uso responsable del almacenamiento en la nube (AWS S3).

### 3.4. Adquisición de Equipo y materiales

El Administrador del Modelo junto con el Ingeniero Cloud gestionan la adquisición y habilitación de todos los recursos tecnológicos e infraestructura en la nube necesarios para instalar y operar el sistema:
1. **Infraestructura de Cómputo AWS EC2:**
   - **Instancia EC2 Frontend (`3.220.77.70`):** Servidor Ubuntu Server 24.04 LTS con Nginx 1.24 para alojamiento del SPA Angular 19 y Reverse Proxy API Gateway.
   - **Instancia EC2 Backend (`34.205.153.192`):** Servidor Ubuntu Server 24.04 LTS con Docker Engine y Docker Compose para la ejecución simultánea de los 7 microservicios NestJS, RabbitMQ y Apache Kafka.
2. **Almacenamiento de Objetos AWS S3:**
   - Aprovisionamiento de Bucket S3 privado para almacenar avatares (`media/users/...`), portadas de recursos (`media/resources/...`) y archivos adjuntos (`files/resources/...`), configurado con reglas CORS y credenciales IAM de mínimo privilegio.
3. **Base de Datos Relacional Cloud:**
   - Instancia gestionada **PostgreSQL en Neon Cloud** con soporte de conexiones SSL y pool transaccional compartido por los microservicios.
4. **Dominio, DNS y Certificados Criptográficos:**
   - Registro del dominio `sgarproject.duckdns.org` y emisión de certificados SSL/TLS mediante Let's Encrypt (Certbot) para tráfico HTTPS en el puerto `443`.
5. **Credenciales Google Cloud Platform (GCP):**
   - Configuración de proyecto OAuth 2.0 y obtención de `GOOGLE_CLIENT_ID` para validación de identidades.

### 3.5. Capacitación

La capacitación se estructura de manera teórico-práctica utilizando el entorno productivo en AWS (`https://sgarproject.duckdns.org`) con datos de prueba controlados (`seed_test_data.cjs`). Se divide según el rol de los participantes para asegurar que cada grupo domine las funcionalidades exactas a las que tiene acceso según los Guards del sistema. Los requerimientos detallados de tiempo, facilitadores y evaluación se especifican en la **Sección 7**.

### 3.6. Entrega Preliminar De Modelo

Una vez completado el aprovisionamiento en AWS y la capacitación inicial, se realiza la entrega preliminar del sistema desplegado:
- Despliegue de la imagen base unificada `backend-auth-local-app:dev` con los 7 microservicios activos y saludables (`Up (healthy)`).
- Ejecución de las migraciones de esquema en PostgreSQL (`0000_silky_mandroid.sql` a `0004_broker_commands.sql`), habilitando tablas de usuarios, roles, permisos, áreas, recursos, sesiones, outbox transaccional y logs de auditoría.
- Publicación del cliente Angular en `/var/www/frontend` accesible vía HTTPS para que los usuarios designados inicien las pruebas funcionales por rol.

### 3.7. Prueba Preliminar

Esta actividad comprende la puesta en marcha controlada del modelo y la ejecución de pruebas integrales extremo a extremo (E2E) en el entorno AWS:
1. **Pruebas de Autenticación y Sesiones:** Inicio de sesión con Google, emisión de JWT en cookies `SameSite=Strict`, lectura de `/auth/me` y cierre de sesiones.
2. **Pruebas de Control de Acceso (RBAC):** Verificación de rutas globales (`/admin/*`) para `superadministrador`, rutas departamentales (`/area-admin/areas/:area/*`) para `administrador` de área, y rutas operativas (`/area-user/areas/:area/resources`) para `usuario normal`.
3. **Pruebas de Integración S3:** Subida, visualización y reemplazo de avatares de usuario, imágenes de portada y archivos binarios de recursos.
4. **Pruebas de Mensajería y Auditoría:** Verificación de que cada acción de lectura/escritura publique eventos asíncronos en Kafka/RabbitMQ y se registre en `audit-service`.

### 3.8. Retroalimentación de las Pruebas Preliminares

Durante las pruebas preliminares con usuarios en la infraestructura AWS se recopilaron observaciones clave que fueron resueltas e incorporadas antes de la entrega final:
1. **Corrección de Error `HTTP 413 (Payload Too Large)` al subir imágenes:** Se implementó en el frontend (`image-compress.util.ts`) compresión automática en cliente mediante HTML5 Canvas (redimensionamiento a 512×512 px en JPEG calidad 0.85, reduciendo imágenes de 3–8 MB a ~50 KB).
2. **Corrección de Rutas de Avatar por Rol (`403 Forbidden`):** Se ajustó el consumo de endpoints en `user-list.component.ts` para usar `/admin/users/:id/avatar` cuando opera el Superadministrador y `/area-admin/areas/:area/users/:id/avatar` cuando opera el Administrador de Área, además de sincronizar de inmediato el avatar en la barra de navegación.
3. **Mapeo de Nombres de Roles en Tablas:** Se reemplazó la visualización de IDs numéricos (`Rol 3`, `Rol 6`) por etiquetas legibles con insignias de color según jerarquía (`ADMINISTRADOR`, `ADMINISTRADOR DE ÁREA`, `OPERADOR`, `USUARIO REGULAR`).
4. **Eliminación en Cascada en AWS S3:** Se implementó en `users-service` y `resources-service` la eliminación automática de objetos vinculados en el bucket S3 (`avatarS3Key`, `imageS3Key` y `s3Key`) previo al borrado del registro en PostgreSQL, evitando archivos huérfanos en la nube.
5. **Visualización del Nombre del Área al Iniciar Sesión:** Se incorporó en el backend (`auth-service` mediante `LEFT JOIN areas`) y en el frontend (`area-map.util.ts`, `auth.service.ts`, `dashboard.component.ts` y `main-layout`) el despliegue del nombre exacto del departamento asignado en el Dashboard y barra superior para todos los usuarios desde `area_admin` hacia abajo.

### 3.9. Liberación de Recursos y Entrega del Proyecto

Corresponde a la etapa final donde se empaquetan y despliegan las versiones definitivas (`frontend-dist.tar.gz` en EC2 Frontend y `backend-update.tar.gz` en EC2 Backend), se verifica el estado `healthy` de la totalidad de los contenedores Docker, se liberan los recursos temporales de prueba y el sistema **SGAR** inicia oficialmente su **marcha blanca** en producción bajo monitoreo continuo de logs y auditoría.

---

## 4. Programación de Actividades del Plan de Implantación

### 4.1. Cuadro de Actividades del Plan de Implantación, para el sistema

A continuación se detalla la secuencia de actividades ejecutadas para la implantación de **SGAR**, su duración en días y sus dependencias predecesoras:

| No. | Actividad | Tiempo (días) | Efectividad Predecesora |
| :---: | :--- | :---: | :---: |
| **A** | Conformación del equipo y planificación de arquitectura AWS | 3 | - |
| **B** | Difusión de la propuesta SGAR en las áreas de la organización | 2 | A |
| **C** | Aprovisionamiento de instancias AWS EC2, Bucket S3 y Neon PostgreSQL | 3 | A |
| **D** | Configuración de red, Security Groups, dominio DuckDNS y SSL/TLS en Nginx | 2 | C |
| **E** | Despliegue de contenedores Docker (7 microservicios NestJS, RabbitMQ, Kafka) | 4 | C – D |
| **F** | Ejecución de migraciones SQL (Drizzle) y carga de semillas iniciales (`seed`) | 2 | E |
| **G** | Compilación y despliegue del Frontend Angular 19 en servidor Nginx | 2 | D – E |
| **H** | Capacitación a Superadministradores, Administradores de Área y Operadores | 3 | B – G |
| **I** | Entrega preliminar del modelo y ejecución de pruebas preliminares en AWS | 4 | F – G – H |
| **J** | Retroalimentación y aplicación de mejoras (S3 Cascade, Canvas, Área en Dashboard) | 3 | I |
| **K** | Liberación de recursos, validación final y puesta en Marcha Blanca | 2 | J |
| | **TOTAL TIEMPO ESTIMADO DE IMPLANTACIÓN** | **30 días** | |

### 4.2. Cronograma de Actividades

El cronograma de implantación se distribuye a lo largo de **6 semanas (Octubre – Noviembre 2026)**:

| Actividad | Semana 1 | Semana 2 | Semana 3 | Semana 4 | Semana 5 | Semana 6 | Fechas de Ejecución |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **A.** Planificación y equipo del proyecto | ███ | | | | | | 05/10/2026 – 07/10/2026 |
| **B.** Difusión de propuesta en áreas | ██ | | | | | | 08/10/2026 – 09/10/2026 |
| **C.** Aprovisionamiento AWS EC2, S3 y DB | | ███ | | | | | 12/10/2026 – 14/10/2026 |
| **D.** Configuración API Gateway Nginx y SSL | | ██ | | | | | 15/10/2026 – 16/10/2026 |
| **E.** Despliegue Docker Microservicios y Brokers | | | ████ | | | | 19/10/2026 – 22/10/2026 |
| **F.** Migraciones SQL y datos iniciales | | | ██ | | | | 23/10/2026 – 26/10/2026 |
| **G.** Despliegue Frontend Angular 19 SPA | | | | ██ | | | 27/10/2026 – 28/10/2026 |
| **H.** Capacitación por roles de usuario | | | | ███ | | | 29/10/2026 – 02/11/2026 |
| **I.** Entrega y Pruebas Preliminares en AWS | | | | | ████ | | 03/11/2026 – 06/11/2026 |
| **J.** Retroalimentación y ajustes técnicos | | | | | | ███ | 09/11/2026 – 11/11/2026 |
| **K.** Liberación y Marcha Blanca productiva | | | | | | ██ | 12/11/2026 – 16/11/2026 |

### 4.3. Matriz de Responsabilidad

Se describen los participantes respecto de su nivel de responsabilidad en cada actividad de la implantación de **SGAR**:

> **CLAVE:** **R** = Responsabilidad Principal; **S** = Responsabilidad de Apoyo; **O** = Responsabilidad de Operación.

| No. | ACTIVIDADES | Comité Colaborador del Proyecto | Comisión del Cliente (Jefes de Área) | Administrador del Modelo (Jefe Proyecto) | Ingeniero de Sistemas (Cloud / Backend) | Técnico de Sistemas (Frontend / QA) | Supervisor de Seguridad / Auditor | Especialista de Red / Infraestructura | Personal del Modelo (Usuarios Finales) |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **1** | Conformación y planificación del proyecto | R | S | R | S | | | | |
| **2** | Difusión de la propuesta en la empresa | S | R | R | | | | | O |
| **3** | Aprovisionamiento Cloud AWS (EC2, S3, DB) | | | S | R | | S | R | |
| **4** | Configuración API Gateway Nginx y SSL | | | S | R | S | S | R | |
| **5** | Despliegue de Microservicios y Brokers | | | S | R | O | | S | |
| **6** | Migraciones SQL y configuración RBAC | | | S | R | O | S | | |
| **7** | Despliegue del Frontend Angular 19 | | | S | S | R | | | |
| **8** | Capacitación de usuarios por rol | | S | R | S | R | O | | O |
| **9** | Entrega y Pruebas Preliminares | | S | S | R | R | R | | O |
| **10** | Retroalimentación y correcciones (S3/UI) | | S | S | R | R | O | | |
| **11** | Liberación de recursos y Marcha Blanca | R | R | R | O | O | O | O | O |

### 4.4. Análisis de riesgos

Para asegurar la continuidad operativa durante y después de la implantación en AWS, se identifican y gestionan los siguientes riesgos técnicos y operacionales:

| Nº | Riesgo | Probabilidad | Impacto | Estrategia de Mitigación | Responsable |
| :---: | :--- | :---: | :---: | :--- | :--- |
| **1** | **Cambio de IP pública en instancias AWS EC2** tras reinicio o detención de servidores, rompiendo el enrutamiento entre Nginx y el Backend. | Media | Alto | Asociar Elastic IP o actualizar inmediatamente los bloques `proxy_pass` en Nginx y el registro DNS en DuckDNS; verificar conectividad de puertos antes de abrir tráfico. | Ingeniero de Sistemas (Cloud) |
| **2** | **Rechazo de subida de imágenes o avatares (`HTTP 413 Payload Too Large`)** por límites de cuerpo de petición en Nginx. | Alta | Medio | Compresión automática en el navegador (`image-compress.util.ts`) a 512×512 JPEG (~50 KB) antes de enviar el formulario multipart, más ajuste de `client_max_body_size` en Nginx. | Técnico de Sistemas (Frontend) |
| **3** | **Acumulación de archivos huérfanos en AWS S3** al eliminar usuarios o recursos desde la base de datos. | Media | Medio | Implementación de borrado en cascada (`storage.remove` y `storage.removeFile`) en `users-service` y `resources-service` previo al `DELETE` en PostgreSQL. | Ingeniero de Sistemas (Backend) |
| **4** | **Bloqueo de peticiones al bucket S3 o APIs por políticas CORS** mal configuradas en navegadores modernos. | Media | Alto | Definición explícita de reglas CORS en el bucket S3 (`AllowedOrigins: *`, métodos `GET, PUT, POST, DELETE, HEAD` y exposición de `ETag`) y cabeceras en el Gateway. | Especialista de Infraestructura |
| **5** | **Pérdida de eventos de auditoría** ante caídas temporales de RabbitMQ o Apache Kafka. | Baja | Alto | Uso del patrón **Transactional Outbox** (`auth_outbox`, `application_outbox`) en PostgreSQL con workers de reintento automático y bloqueo de filas (`FOR UPDATE SKIP LOCKED`). | Ingeniero de Sistemas (Backend) |
| **6** | **Intentos de acceso no autorizado entre áreas departamentales** o escalamiento de privilegios. | Media | Crítico | Doble validación con `RoleGuard` en Angular y `AreaAdminGuard` / `SuperadminGuard` en NestJS verificando `users.area_id` y permisos en cada transacción SQL. | Supervisor de Seguridad |

### 4.5. Plan de contingencia

En caso de presentarse una falla crítica durante una ventana de actualización o despliegue en cualquiera de sus etapas, se ejecutará el siguiente procedimiento de **Vuelta Atrás (Rollback)** para restaurar el servicio en menos de 10 minutos:

1. **Contingencia en la Instancia EC2 de Backend (`34.205.153.192`):**
   - **Respaldo previo de configuración:** Se mantienen copias versionadas del orquestador en `/home/ubuntu/backend/` (`docker-compose.yml.bak`, `docker-compose.yml.before-network`, `docker-compose.yml.before-http-bind`).
   - **Rollback de Contenedores e Imagen:** Si una actualización empaquetada (`backend-update.tar.gz`) presenta errores al compilar o iniciar, se restaura el árbol de código con `git checkout -- .` en `/home/ubuntu/backend`, se reconstruye la imagen estable (`docker compose build audit`) y se recrean los servicios (`docker compose up -d`).
   - **Reinicio aislado de Brokers:** Si Kafka o RabbitMQ entran en estado degradado, se reinician de forma aislada (`docker compose restart rabbitmq kafka`) sin afectar la persistencia, dado que los eventos pendientes permanecen resguardados en las tablas `auth_outbox` y `application_outbox` de PostgreSQL.

2. **Contingencia en la Instancia EC2 de Frontend (`3.220.77.70`):**
   - Antes de descomprimir un nuevo paquete en `/var/www/frontend/`, se conserva el paquete estable anterior en `/home/ubuntu/frontend-dist.tar.gz.bak`.
   - En caso de anomalía visual o de enrutamiento en el SPA, se ejecuta:
     ```bash
     sudo rm -rf /var/www/frontend/* && sudo tar -xzvf /home/ubuntu/frontend-dist.tar.gz.bak -C /var/www/frontend/ && sudo systemctl reload nginx
     ```
   - Esto revierte la interfaz web de forma instantánea y sin tiempo de inactividad (zero-downtime reload en Nginx).

3. **Contingencia en Base de Datos (Neon PostgreSQL) y AWS S3:**
   - Uso de capacidades de *Point-in-Time Restore (PITR)* y ramas (branches) de **Neon PostgreSQL** para revertir cualquier migración fallida a un estado exacto previo al despliegue.
   - Todas las migraciones en `database/drizzle/` son aditivas e idempotentes, evitando la destrucción de columnas o tablas en producción.

---

## 5. Método de implantación

Para la puesta en marcha de **SGAR** se seleccionó el **Método de Implantación por Fases y Piloto por Áreas Departamentales**, articulado en **5 hitos sucesivos**:

1. **Hito 1 — Aprovisionamiento de Infraestructura Base y Persistencia Cloud:**  
   Creación y aseguramiento de la base de datos PostgreSQL en Neon, configuración del bucket privado en AWS S3 y levantamiento de las dos instancias EC2 (Frontend y Backend) con sus respectivas llaves SSH y reglas de firewall.
2. **Hito 2 — Despliegue del Núcleo de Microservicios y Mensajería Asíncrona:**  
   Instalación de Docker Compose en la EC2 de Backend y puesta en marcha de los 7 microservicios (`auth`, `roles`, `permissions`, `resources`, `areas`, `users`, `audit`) junto con RabbitMQ y Apache Kafka, verificando los *healthchecks* internos de cada contenedor.
3. **Hito 3 — Configuración del API Gateway HTTPS y Despliegue del Frontend SPA:**  
   Configuración de Nginx en la EC2 de Frontend con certificados SSL para `https://sgarproject.duckdns.org`, mapeo de rutas hacia los puertos `3000–3006` del backend y publicación del compilado de producción de Angular 19.
4. **Hito 4 — Piloto Controlado por Roles y Retroalimentación Técnica (Fase 2B):**  
   Apertura del sistema para pruebas con cuentas piloto de cada rol (`superadministrador`, `administrador` de TI y RRHH, `usuario normal` de Operaciones y Finanzas, y `Auditor`). Aplicación de mejoras derivadas del piloto: compresión Canvas de avatares, borrado en cascada S3 y visualización del nombre del área en el Dashboard.
5. **Hito 5 — Liberación General y Marcha Blanca:**  
   Habilitación completa para todas las áreas departamentales de la organización con monitoreo activo desde el panel de Auditoría Global y Departamental.

---

## 6. Elaboración de documentación técnica de apoyo

Para respaldar la implantación, operación y mantenimiento evolutivo del proyecto en sus etapas sucesivas, se elaboró un conjunto estructurado de informes y manuales técnicos alojados en los repositorios del proyecto:

### 6.1. Documentos de Avances y Especificaciones Modulares (Repositorio Backend)
- **`README.md` (Backend):** Guía maestra de arquitectura de los 7 microservicios NestJS, puertos HTTP (`3000` al `3006`), configuración compartida de variables de entorno (`database/.env`) y comandos de verificación.
- **`GOOGLE-AUTH.md`:** Documentación del flujo de autenticación desacoplada con Google Identity Services, validación del `idToken`, emisión de JWT y manejo de sesiones.
- **`CRUD.md`:** Especificación de los endpoints administrativos globales (`/admin/users`, `/admin/roles`, `/admin/permissions`, `/admin/areas`, `/admin/resources`, `/admin/audit`) exclusivos para `superadministrador`.
- **`AREA-ADMIN.md` y `AREA-USER.md`:** Reglas de negocio y autorización SQL para Administradores de Área (`/area-admin/areas/:area/*`) y Usuarios Normales/Operadores (`/area-user/areas/:area/resources`).
- **`AWS-S3-CONFIG.md` e `IMAGES.md`:** Configuración de credenciales AWS S3, estructura de claves (`media/` y `files/`), reglas CORS y endpoints multipart para avatares y archivos de recursos.
- **`AUDIT-EVENTS.md` y `BROKER-RPC.md`:** Especificación de eventos de auditoría, patrón Outbox y comandos RPC sobre RabbitMQ y Apache Kafka.
- **`SEARCH.md`:** Documentación de paginación, filtros dinámicos, ordenamiento y búsqueda por texto o nombre en todos los módulos.

### 6.2. Informe Final de Arquitectura y Entrega (Repositorio Frontend)
- **`ENTREGA-ARQUITECTURA-AWS_Fase2B.md`:** Informe técnico consolidado de la entrega en AWS que documenta el diagrama general de arquitectura, políticas de tokens y cookies seguras, configuración del API Gateway Nginx, matriz de Guards RBAC, flujos asíncronos con brokers y el registro detallado de las optimizaciones implementadas en producción.
- **`PLAN-DE-IMPLANTACION-AWS.md` (El presente documento):** Plan maestro de implantación, programación de actividades, matriz de responsabilidades, gestión de riesgos, contingencia y capacitación.

---

## 7. Formulación del programa para la capacitación

Para asegurar la correcta operación del sistema **SGAR** desde el primer día de marcha blanca, se diseñó el siguiente programa de capacitación segmentado por perfil de usuario:

### 7.1. Tiempo

El programa tiene una duración total de **12 horas cronológicas** distribuidas en **3 jornadas de 4 horas cada una** (3 días hábiles), combinando exposición guiada (40%) y práctica directa en el entorno cloud `https://sgarproject.duckdns.org` (60%).

### 7.2. Encargados y Facilitadores

- **Facilitador Principal (Arquitectura y Administración Global):** Administrador del Modelo / Ingeniero de Sistemas Backend.
- **Facilitador de Interfaz y Operación Departamental:** Técnico de Sistemas Frontend / Especialista QA.
- **Facilitador de Seguridad y Trazabilidad:** Supervisor de Seguridad y Auditoría.

### 7.3. Material y Equipo

- Acceso en línea a la plataforma productiva en AWS (`https://sgarproject.duckdns.org`).
- Cuentas institucionales habilitadas con **Google OAuth 2.0** pre-asignadas a cada rol y área departamental.
- Proyector multimedia, computadores portátiles con navegador moderno (Chrome/Edge), conexión a internet de alta velocidad y manuales digitales basados en `ENTREGA-ARQUITECTURA-AWS_Fase2B.md`.

### 7.4. Grupos de Trabajo

Los participantes se dividen en **4 grupos de trabajo** alineados exactamente con los roles de seguridad del sistema:

| Grupo | Rol en el Sistema SGAR | Perfil de los Participantes | Cantidad Estimada |
| :---: | :--- | :--- | :---: |
| **Grupo 1** | `superadministrador` | Administradores de TI e Infraestructura Global | 2 – 3 personas |
| **Grupo 2** | `administrador` *(Admin de Área)* | Jefes y Coordinadores de Área (*TI, RRHH, Finanzas, Operaciones, Innovación*) | 5 – 8 personas |
| **Grupo 3** | `usuario normal` *(Operador / Regular)* | Personal operativo y analistas encargados del inventario de recursos de su área | 15 – 25 personas |
| **Grupo 4** | `Auditor` | Personal de Auditoría y Control Interno | 2 – 4 personas |

### 7.5. Temática

| Jornada | Grupo Objetivo | Temática y Contenidos Prácticos | Duración |
| :---: | :--- | :--- | :---: |
| **Día 1** | **Todos los Grupos** + **Grupo 1 (`superadministrador`)** | **Módulo 1 (General):** Ingreso seguro con Google OAuth 2.0, gestión de avatar personal, reconocimiento del Dashboard y cierre seguro de sesiones.<br>**Módulo 2 (Superadmin):** Creación y activación de Áreas departamentales, definición de Roles y Permisos (`module` vinculado al nombre del área), alta global de usuarios y monitoreo general. | 4 horas |
| **Día 2** | **Grupo 2 (`administrador` de Área)** | **Módulo 3 (Gestión Departamental):** Reconocimiento del área asignada en el Dashboard (`Panel de Área — [Nombre del Área]`), alta y activación/desactivación de usuarios de su departamento (`/mi-area/users`), carga de avatares de su equipo, administración del catálogo de recursos del área (`/mi-area/resources`) y revisión de auditoría departamental. | 4 horas |
| **Día 3** | **Grupo 3 (`usuario normal` / Operador)** y **Grupo 4 (`Auditor`)** | **Módulo 4 (Operación de Recursos):** Visualización del panel operativo (`Mi Panel — [Nombre del Área]`), creación y edición de recursos asignados (`/mis-recursos`), subida de imágenes de portada y descarga/carga de archivos adjuntos en AWS S3.<br>**Módulo 5 (Fiscalización):** Uso de filtros avanzados, búsqueda por acción/entidad y revisión de trazabilidad asíncrona en el módulo de Auditoría (`/audit`). | 4 horas |

### 7.6. Plan de evaluación

Al finalizar cada jornada se aplica una **evaluación práctica en vivo (Checklist de Competencias)** sobre el entorno SGAR:
1. **Evaluación Grupo 1 (Superadmin):** Crear un área nueva, configurar su permiso asociado y asignar un Administrador de Área verificando su acceso (Ponderación: 100% práctico).
2. **Evaluación Grupo 2 (Admin de Área):** Registrar un operador dentro de su área, asignarle un avatar y publicar un recurso departamental con imagen y archivo en S3 verificando que se refleje en la auditoría del área.
3. **Evaluación Grupo 3 y 4 (Operadores y Auditores):** Subir y actualizar un recurso operativo con adjunto binario, y localizar el evento generado en el registro de auditoría filtrando por fecha y tipo de acción.
- **Criterio de aprobación:** Ejecución exitosa de al menos el **85%** de las tareas prácticas asignadas a su rol.

---

## 8. Determinación de las necesidades de recursos para la implantación

La asignación de recursos humanos, materiales y tecnológicos en la nube requeridos para la implantación de **SGAR** se detalla a continuación.

### 8.1. Recurso Humano

| RECURSO HUMANO | | | | |
| :---: | :--- | :---: | :--- | :--- |
| **No.** | **Nombre del puesto** | **Cantidad** | **Jefe inmediato** | **Perfil** |
| **1** | **Administrador del Sistema / Líder de Proyecto** | 1 | Comité Directivo / Gerencia TI | Graduado en Ingeniería en Informática o afín. Experiencia en gestión de proyectos de software, arquitecturas distribuidas, control de despliegues en la nube y liderazgo de equipos técnicos. Dominio de inglés técnico. |
| **2** | **Ingeniero de Arquitectura Cloud & Backend** | 1 | Administrador del Sistema | Ingeniero Informático con experiencia en **Amazon Web Services (EC2, S3, IAM)**, contenedorización con **Docker / Docker Compose**, servidores **Nginx**, microservicios en **NestJS (Node.js/TypeScript)**, **PostgreSQL (Drizzle ORM)** y brokers **RabbitMQ / Apache Kafka**. |
| **3** | **Ingeniero / Técnico Desarrollador Frontend & QA** | 1 | Administrador del Sistema | Profesional en Desarrollo de Software con dominio de **Angular 19**, TypeScript, Angular Material, seguridad en cliente (JWT, Cookies `SameSite`, Guards RBAC, interceptores HTTP), procesamiento de imágenes en Canvas y pruebas E2E. |
| **4** | **Supervisor de Seguridad y Auditoría TI** | 1 | Comité Colaborador / Gerencia | Especialista en ciberseguridad y control interno con conocimientos en OAuth 2.0, políticas CORS, cifrado TLS/HTTPS, control de acceso basado en roles (RBAC) y trazabilidad de logs de auditoría. |

### 8.2. Recurso material y tecnológico

Para que el plan de implantación y las sesiones de puesta en marcha se desarrollen de manera óptima, se dispone tanto del equipamiento físico como de la infraestructura cloud en **AWS**:

| No. | RECURSO | CANTIDAD | DISPONIBILIDAD: Usuarios | DISPONIBILIDAD: Gerencia | DISPONIBILIDAD: Administrativos |
| :---: | :--- | :---: | :---: | :---: | :---: |
| **1** | **Instancia AWS EC2 Frontend** (`3.220.77.70` — Ubuntu 24.04 + Nginx + SSL) | 1 | SI | SI | SI |
| **2** | **Instancia AWS EC2 Backend** (`34.205.153.192` — Docker + 7 Microservicios + Brokers) | 1 | NO *(Acceso interno vía API GW)* | SI | SI |
| **3** | **Bucket Amazon S3** (Almacenamiento privado de avatares, imágenes y archivos) | 1 | SI *(Vía plataforma)* | SI | SI |
| **4** | **Base de Datos PostgreSQL en Neon Cloud** (Pool transaccional con SSL) | 1 | NO *(Uso exclusivo Backend)* | SI | SI |
| **5** | **Dominio Público y Certificado SSL/TLS** (`https://sgarproject.duckdns.org`) | 1 | SI | SI | SI |
| **6** | **Dependencias / Sala de Capacitación y Pruebas** | 1 | SI | SI | SI |
| **7** | **Proyector multimedia** | 3 | SI | SI | SI |
| **8** | **Laptop / Estaciones de trabajo para despliegue y pruebas** | 5 | SI | SI | SI |
| **9** | **Impresora Láser** | 1 | SI | SI | SI |
| **10** | **Conexión a Red / Internet de Alta Velocidad** | 5 | SI | SI | SI |
| **11** | **Equipo de Audio** | 1 | SI | SI | SI |
| **12** | **Libreta para apuntes** | 50 | SI | SI | SI |
| **13** | **Lápices** | 50 | SI | SI | SI |
| **14** | **Refrigerios** | 50 | SI | SI | SI |

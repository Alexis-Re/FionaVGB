# Despensa Fiona · sistema de gestión

Base inicial del ERP mobile-first para **Despensa Fiona**, en Julio Argentino Roca 1146, Villa General Belgrano.

## Tecnologías

- `apps/web`: Vue 3, TypeScript, Vite y PWA.
- `apps/api`: Node.js, NestJS y Prisma.
- Base de datos local: PostgreSQL 16 mediante Docker Compose.

## Requisitos

- Node.js 20 o superior.
- npm 10 o superior.
- Docker Desktop para crear una base PostgreSQL local, o una URL de PostgreSQL propia en `apps/api/.env`.

## Puesta en marcha

1. Instalar dependencias desde la raíz: `npm install`.
2. Crear `apps/api/.env` copiando `apps/api/.env.example`.
3. Iniciar PostgreSQL con `npm run db:up` (Docker, puerto local `5433`), o configurar `DATABASE_URL` para apuntar a una base PostgreSQL existente.
4. Generar el cliente y crear las tablas: `npm run db:generate` y `npm run db:migrate`.
5. Cargar los rubros iniciales: `npm run db:seed`.
6. Crear la primera cuenta OWNER (ver “Crear la primera cuenta”).
7. Iniciar la API y la PWA: `npm run dev`.
8. Abrir la dirección que Vite muestra en la terminal (por defecto `http://localhost:5173`).

La API queda en `http://localhost:3001/api`. El comando de seed crea los rubros iniciales: Fiambrería, Despensa, Limpieza, Cigarrillos, Hielo, Carbón, Higiene personal y Bebidas.

## Inicio de sesión y permisos

La API exige autenticación por defecto. Solo quedan públicos `GET /api/health`, `POST /api/auth/login` y `POST /api/auth/logout`; las nuevas rutas también quedan denegadas hasta declarar sus permisos.

- Inicio de sesión con correo y contraseña. Las contraseñas se guardan con scrypt; no se guarda la contraseña original.
- La sesión usa un token aleatorio en una cookie `HttpOnly`, `SameSite=Lax`, con vencimiento y revocación en PostgreSQL. El navegador no guarda el token en `localStorage`.
- `OWNER`: acceso completo, administración del comercio y gestión de usuarios.
- `STAFF`: operación diaria en productos, proveedores, stock, pedidos y listas; no puede administrar cuentas ni editar los datos del comercio.
- Cada usuario tiene su cuenta. El OWNER puede crear cuentas, cambiar su rol y desactivarlas desde **Usuarios**. Al desactivar, se revocan sus sesiones. Cada persona también puede cambiar su propia contraseña.
- Las mutaciones requieren un encabezado anti-CSRF y CORS solo permite los orígenes configurados.

### Crear la primera cuenta

`npm run auth:bootstrap` crea un OWNER únicamente cuando todavía no hay usuarios. En PowerShell, ejecutá desde la raíz y elegí una contraseña larga (mínimo 12 caracteres). El siguiente ejemplo solicita la contraseña sin mostrarla y limpia las variables al terminar:

```powershell
$env:OWNER_EMAIL = Read-Host "Correo del OWNER"
$env:OWNER_NAME = Read-Host "Nombre"
$secure = Read-Host "Contraseña inicial (12+ caracteres)" -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $env:OWNER_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  npm run auth:bootstrap
} finally {
  Remove-Item Env:OWNER_EMAIL, Env:OWNER_NAME, Env:OWNER_PASSWORD -ErrorAction SilentlyContinue
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  Remove-Variable secure, pointer -ErrorAction SilentlyContinue
}
```

No agregues estas credenciales al código, a `.env.example`, al repositorio ni a un chat. Para crear las demás cuentas, iniciá sesión como OWNER y usá la sección **Usuarios**.

### Configuración antes de publicar

- Aplicá las migraciones a la base del entorno con `npm run db:migrate`; el despliegue no crea usuarios automáticamente.
- Configurá `CORS_ORIGIN` con el origen HTTPS exacto de la PWA y `NODE_ENV=production` en la API.
- Mantené frontend y API bajo el mismo sitio HTTPS cuando sea posible. `COOKIE_SAME_SITE=lax` es el valor predeterminado; si se alojan en sitios distintos, revisá el diseño de cookies antes de cambiarlo a `none` (requiere HTTPS).
- El limitador de intentos de inicio de sesión vive en memoria y es adecuado para una sola instancia de API. Si se despliegan varias réplicas, usar un limitador compartido (por ejemplo, Redis o el proveedor de hosting).
- La API y la base siguen requiriendo HTTPS, secretos fuera del repositorio y copias de seguridad. Autenticación no reemplaza esas medidas.

Los roles se convierten en permisos explícitos (`products:read`, `products:write`, etc.) en `apps/api/src/auth/permissions.ts`. Al agregar un módulo, declará `@Permissions(...)` en el controlador o método; si se omite, el guard lo deniega. Para crear un permiso nuevo, agréguese al enum y a los roles apropiados.

## Alcance de esta primera base

La primera versión ya permite consultar, cargar, editar y archivar productos y proveedores desde la interfaz móvil. También registra el historial de los precios de venta editados y deja el esquema de datos preparado para listas de proveedores, conteos de stock y pedidos.

Esta versión es una base de desarrollo local. Antes de exponerla en internet faltan despliegue con HTTPS, copias de seguridad, monitoreo y configurar almacenamiento seguro de archivos y las credenciales oficiales de WhatsApp Business.

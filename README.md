# Nautilus — Backend API

**Nautilus** es un sistema integral de gestión académica desarrollado para la **Universidad Nacional Experimental Marítima del Caribe (UMC)**. Su objetivo es modernizar y centralizar los procesos estudiantiles, docentes y administrativos en una sola plataforma segura y escalable.

Entre sus capacidades principales se encuentran:
- **Onboarding Verificado:** Registro controlado mediante vouchers emitidos presencialmente por Control de Estudios, garantizando la integridad del historial académico (materias aprobadas, reprobadas y múltiples intentos).
- **Gestión Académica e Inscripciones:** Validación automática de prelaciones, unidades de crédito mínimas requeridas, cupos de electivas por semestre y detección de choques de horario.
- **Horarios y Maquetación:** Generación de horarios estudiantiles, docentes y oficiales por carrera con exportación a PDF.
- **Documentos Oficiales:** Emisión de Constancias de Calificaciones (UPE-011), Notas para Onboarding y documentos verificables mediante código único y QR.
- **Classroom Multimedia y Noticias Institucionales:** Gestión de publicaciones, tareas, entregas, calificaciones con retroalimentación multimedia y cartelera informativa.

---

## Tecnologías Utilizadas

- **Framework:** [NestJS](https://nestjs.com/) (Node.js + TypeScript)
- **ORM:** [Prisma](https://www.prisma.io/)
- **Base de Datos:** PostgreSQL
- **Autenticación y Seguridad:** JWT (`@nestjs/jwt`), `bcrypt`, Guards personalizados (`JwtAuthGuard`, `RolesGuard`)
- **Validación de Datos:** `class-validator` y `class-transformer`
- **Generación de PDFs:** `pdfmake`
- **Despliegue:** Railway (Backend + PostgreSQL)

---

## Requisitos Previos

Asegúrate de tener instalado en tu equipo:
- **Node.js** `v18+` (recomendado `v20 LTS`)
- **npm** `v9+`
- **PostgreSQL** `v14+` (local o en contenedor Docker)

---

## Inicialización en Entorno Local

### 1. Clonar el repositorio
```bash
git clone https://github.com/Edgarr14/nautilus-backend.git
cd nautilus-backend
```

### 2. Instalar dependencias
```bash
npm install
```

### 3. Configurar variables de entorno
Crea un archivo `.env` en la raíz del proyecto tomando como referencia las siguientes variables:

```env
# Conexión a PostgreSQL local
DATABASE_URL="postgresql://postgres:tu_password@localhost:5432/nautilus_db?schema=public"

# Seguridad JWT
JWT_SECRET="tu_clave_secreta_super_segura"

# Puerto del servidor
PORT=3000

# URL del Frontend (para CORS y enlaces de verificación QR)
FRONTEND_URL="http://localhost:5173"
```

### 4. Ejecutar migraciones y generar el cliente de Prisma
```bash
npx prisma migrate dev
npx prisma generate
```

### 5. Poblar la base de datos (Seed)
Carga las carreras, menciones, pensum, período `HISTORICO` y el usuario administrador inicial:

```bash
npx prisma db seed
```

### 6. Iniciar el servidor en modo desarrollo
```bash
npm run start:dev
```

El servidor quedará escuchando en `http://localhost:3000` (o el puerto definido en `PORT`).

---

## Comandos Útiles

| Comando | Descripción |
| :--- | :--- |
| `npm run start:dev` | Inicia el servidor con recarga automática (*watch mode*). |
| `npm run build` | Compila el proyecto TypeScript a `dist/`. |
| `npm run start:prod` | Ejecuta la versión compilada para producción. |
| `npx prisma studio` | Abre una interfaz visual en el navegador para explorar la base de datos. |
| `npx prisma migrate reset` | Reinicia la base de datos local, reaplica migraciones y ejecuta el seed. |

# Student Management System — Server

Backend REST API for the **Student Management System** (Team **Rosogolla Runtime**, Track: EdTech / Digital Campus, Event: DEV\</\>NEXUS).

---

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **MySQL** (v8.0+ running locally or via Docker)

---

## 1. Create the MySQL Database

Connect to your MySQL server (e.g. `mysql -u root -p`) and run:

```sql
CREATE DATABASE student_mgmt;
```

---

## 2. Environment Setup

Inside the `server/` directory, copy `.env.example` to `.env`:

```bash
# macOS / Linux / Git Bash
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

Update `DATABASE_URL` in `server/.env` if your MySQL username or password differs from the defaults:

```env
PORT=5000
DATABASE_URL="mysql://root:password@localhost:3306/student_mgmt"
JWT_SECRET=change_me
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
```

---

## 3. Install, Migrate, and Seed

From inside the `server/` directory:

```bash
# 1. Install packages
npm install

# 2. Generate Prisma Client and apply the initial migration
npx prisma migrate dev --name init

# 3. Seed realistic demo data
npm run prisma:seed

# 4. Start the development server
npm run dev
```

Verify the server and database connection:

- **API Health:** http://localhost:5000/api/health
- **Database Health:** http://localhost:5000/api/health/db

---

## Database Tools

```bash
# Open Prisma Studio (visual DB browser)
npm run prisma:studio

# Reset database, re-run migrations, and re-seed
npm run db:reset
```

---

## Demo Login Credentials

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@gcelt.edu` | `Admin@123` |
| Faculty | `faculty1@gcelt.edu` .. `faculty4@gcelt.edu` | `Faculty@123` |
| Student | `student1@gcelt.edu` .. `student24@gcelt.edu` | `Student@123` |

---

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start development server with hot-reload (`tsx watch`) |
| `npm run build` | Compile TypeScript into `dist/` |
| `npm start` | Run compiled production build (`node dist/server.js`) |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run prisma:migrate` | Run Prisma database migrations (`prisma migrate dev`) |
| `npm run prisma:seed` | Populate database with deterministic demo data |
| `npm run prisma:studio` | Launch Prisma Studio GUI |
| `npm run db:reset` | Drop, migrate, and re-seed the database |

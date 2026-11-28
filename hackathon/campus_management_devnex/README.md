# Student Management System

**Team:** Rosogolla Runtime  
**Track:** EdTech / Digital Campus  
**Event:** DEV\</\>NEXUS — *"Code. Innovate. Dominate."*

---

## Repository Structure

```text
student-management-system/
├── server/       # Node.js + Express + TypeScript + Prisma (MySQL) API
├── client/       # Vite + React 18 + TypeScript + Tailwind + R3F frontend
├── package.json  # Root scripts to run both apps together
└── README.md
```

---

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **MySQL** (v8.0+ running locally or via Docker)

---

## 1. Database & Environment Setup (`server/`)

1. Create the MySQL database:
   ```sql
   CREATE DATABASE student_mgmt;
   ```
2. Copy `server/.env.example` to `server/.env` and update `DATABASE_URL` if needed:
   ```powershell
   Copy-Item server\.env.example server\.env
   ```
   *(On macOS/Linux: `cp server/.env.example server/.env`)*

---

## 2. Install Dependencies

Run from the repository root:

```bash
npm run install:all
```

Then generate the Prisma Client inside `server/`:

```bash
npm --prefix server run prisma:generate
```

---

## 3. Run Both Server and Client

### Option A: Single command from root (recommended)

```bash
npm run dev
```

### Option B: Separate terminals

```bash
# Terminal 1 — Backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd client
npm run dev
```

- **Frontend:** http://localhost:5173
- **Backend Health Check:** http://localhost:5000/api/health

For individual details, see [server/README.md](./server/README.md) and [client/README.md](./client/README.md).

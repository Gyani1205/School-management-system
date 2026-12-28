# School Register – Attendance & Fee Management System

A full-stack school management application for student attendance and fees, with a rule-based chat assistant that answers report questions from the application's own REST APIs.

Built with React, Node.js, Express, PostgreSQL, and Prisma.

## Contents

- [Features](#features)
- [User roles](#user-roles)
- [Technology stack](#technology-stack)
- [Application architecture](#application-architecture)
- [MCP tools](#mcp-tools)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation and setup](#installation--setup)
- [Demo login credentials](#demo-login-credentials)
- [API overview](#api-overview)
- [Database design](#database-design)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Security](#security)
- [Known limitations](#known-limitations)
- [Future improvements](#future-improvements)
- [License](#license)

## Features

### 1. Authentication & Role-Based Access
- Secure login using JWT authentication.
- Password hashing with bcrypt.
- Two roles: Super Admin and Teacher.
- Server-side role and section-level authorization.
- No public registration.

### 2. Attendance Management
- Mark students Present or Absent.
- Teachers can manage attendance for their assigned sections.
- Edit previously saved attendance.
- Browse attendance history.
- Generate attendance reports for selected date ranges.
- Calculate section-wise attendance percentages.

### 3. Fee Management
- Assign total fees to individual students.
- Record student payments.
- Track total fees, collected amounts, and outstanding balances.
- View payment history.
- Search and filter fee records.
- Prevent overpayments and invalid fee updates.

### 4. AI-Style Report Chat Assistant
- Super Admin-only chat interface.
- Understands supported natural-language attendance and fee questions.
- Answers questions about fee collection, outstanding balances, unpaid students, attendance percentages, and section comparisons.
- Supports date-based queries.
- Generates links to corresponding reports.
- Uses existing REST APIs rather than accessing the database directly.
- Rule-based implementation: no external LLM API or API key required.

**The assistant is not an AI language model.** A parser written in JavaScript matches the words and dates in a question to a fixed set of reports. It does not use Gemini, OpenAI or any other LLM. If it cannot interpret a question, it asks for clarification or lists what it supports.

Example questions:

- How much fee was collected in the last 2 weeks?
- Which students have not paid anything yet?
- Which section had the lowest attendance in the last 7 days?
- Attendance percentage for Section A in December

## User Roles

| Capability | Super Admin | Teacher |
|---|---|---|
| Mark and edit attendance | All sections | Assigned sections only |
| View attendance history | All sections | Assigned sections only |
| Attendance reports | Yes | No |
| Fees, payments and fee reports | Yes | No |
| Report chat assistant | Yes | No |

The server enforces these rules on every request; hiding menu items is only a convenience.


## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, React Router, Axios, Tailwind CSS, Vite |
| Backend | Node.js, Express 5, Zod |
| Database | PostgreSQL |
| ORM | Prisma 6 |
| Authentication | JWT, bcrypt |
| Testing | Node.js Test Runner, Supertest |

## Application Architecture

The pages for attendance, fees and reports call the REST API directly. The chat assistant takes a longer route that ends at the same API:

```text
React Frontend
      |  POST /api/chat  (user's JWT; Super Admin only)
      v
Express Chat API
      |
      v
Rule-Based Agent
      |
      v
MCP Client
      |  in-memory transport
      v
MCP Server
      |
      v
Eight MCP Tools
      |  HTTP GET, forwarding the same JWT
      v
Authenticated REST APIs  (verify the token and role again)
      |
      v
Backend Services
      |
      v
Prisma ORM
      |
      v
PostgreSQL
```

- **The agent never accesses PostgreSQL or Prisma.** It parses the question, calls tools and words the result. It is rule-based and uses no Gemini, OpenAI or other LLM.
- **Tools call the existing REST API.** They contain no queries of their own.
- **Identity comes only from the request.** The chat controller passes the caller's `Authorization` header to the API client. No tool accepts a token, user ID or role as an argument.
- **The REST middleware enforces access.** It verifies the JWT, reads the user's current role from the database and rejects roles that are not explicitly allowed.
- **MCP is internal.** The client and server are created inside the API process for each chat request. There is no public MCP endpoint.

The authentication middleware and login use Prisma themselves; the restriction above applies to the agent and the MCP tools.

## MCP Tools

The tools use the [Model Context Protocol](https://modelcontextprotocol.io). All eight are read-only: each sends a single `GET` request and is annotated with `readOnlyHint`.

| Tool | Purpose | REST endpoint | Arguments | Read-only |
|---|---|---|---|---|
| `list_sections` | Class sections and their student counts | `GET /api/sections` | None | Yes |
| `get_fees_collected` | Fees collected between two dates | `GET /api/reports/fees/collected` | `startDate`, `endDate`, `sectionId?` | Yes |
| `get_outstanding_fees` | Fees still due as of now | `GET /api/reports/fees/outstanding` | `sectionId?` | Yes |
| `get_unpaid_students` | Students who have paid nothing, with the total they owe | `GET /api/reports/fees/unpaid-students` | `sectionId?` | Yes |
| `get_monthly_fee_comparison` | This month to date against last month | `GET /api/reports/fees/monthly-comparison` | `asOf?`, `sectionId?` | Yes |
| `get_attendance_percentage` | Attendance percentage between two dates | `GET /api/reports/attendance/percentage` | `startDate`, `endDate`, `sectionId?` | Yes |
| `get_absences` | Absent students between two dates | `GET /api/reports/attendance/absences` | `startDate`, `endDate`, `sectionId?` | Yes |
| `compare_section_attendance` | Sections ranked by attendance | `GET /api/reports/attendance/section-comparison` | `startDate`, `endDate` | Yes |

`?` marks an optional argument. Dates use `YYYY-MM-DD`.

How the parts interact (`server/src/mcp/`):

1. `apiClient.js` builds an HTTP client bound to the caller's `Authorization` header.
2. `server.js` registers every entry in `tools.js` as a tool that calls that client.
3. `client.js` connects an MCP client to the server in memory and gives the agent a `call(name, args)` function.
4. The controller closes the connection when the reply is ready.

Report answers include a link to the matching report page with the same filters.

## Project Structure

```text
School-management-system/
├── client/
│   ├── src/
│   │   ├── api/client.js          # Axios instance and token storage
│   │   ├── components/            # Layout, PaymentTable, ReportShell, ui
│   │   ├── context/               # AuthContext, ToastContext
│   │   ├── pages/                 # Login, Dashboard, attendance, fee, report and chat pages
│   │   ├── utils/                 # format, useFetch, useReportFilters
│   │   ├── App.jsx                # Routes
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── vite.config.js             # Dev server and /api proxy
│   └── package.json
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.js
│   ├── scripts/
│   │   ├── setup-env.js           # Creates server/.env
│   │   └── test.js                # Test runner (test database only)
│   ├── src/
│   │   ├── chat/                  # agent, parser, dateParser, intents, formatter
│   │   ├── config/                # env, db
│   │   ├── controllers/index.js
│   │   ├── mcp/
│   │   │   ├── apiClient.js
│   │   │   ├── client.js
│   │   │   ├── server.js
│   │   │   └── tools.js
│   │   ├── middleware/            # auth, sectionAccess, validate, errorHandler
│   │   ├── routes/index.js
│   │   ├── services/              # auth, section, attendance, fee, report
│   │   ├── utils/                 # dates, errors, money
│   │   ├── validators/schemas.js
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/                     # api, mcp and parser tests
│   ├── .env.example
│   └── package.json
├── docker-compose.yml
├── package.json
├── package-lock.json
├── README.md
└── .gitignore
```

## Prerequisites

Install the following:

- Node.js 22 or newer (required)
- npm 10+
- PostgreSQL 14+ or Docker
- Git

Check what is installed:

```powershell
node -v
npm -v
git --version
```

## Installation & Setup

The commands below work in Windows PowerShell. The `git` and `npm` commands are the same on macOS and Linux. Run all `npm` commands from the project root.

### Step 1: Clone the repository

```powershell
git clone https://github.com/Gyani1205/School-management-system.git
cd School-management-system
```

### Step 2: Install dependencies

```powershell
npm install
```

This installs both the frontend and backend, and generates the Prisma client.

### Step 3: Create the PostgreSQL databases

Use **either** option.

**Option A: PostgreSQL installed on Windows**

Open `psql` as the `postgres` superuser. Replace `16` with your installed version:

```powershell
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -U postgres -h localhost
```

Enter the password you chose when installing PostgreSQL, then run:

```sql
CREATE USER school WITH PASSWORD 'YOUR_PASSWORD' CREATEDB;
CREATE DATABASE school OWNER school;
CREATE DATABASE school_test OWNER school;
\q
```

`school` holds the application data. `school_test` is used only by the automated tests.

**Option B: Docker**

```powershell
docker compose up -d
docker compose exec postgres createdb -U school school_test
```

Wait a few seconds between the two commands while PostgreSQL starts. Docker uses the user `school` with the development password `school`. If PostgreSQL is already installed on your computer, port 5432 may be in use.

### Step 4: Configure environment variables

```powershell
npm run setup:env
notepad server\.env
```

`setup:env` creates `server/.env` with a random JWT secret. It leaves an existing file unchanged. Set the password in **both** database URLs to the one used in Step 3 (with Docker, the defaults already match).

```env
DATABASE_URL="postgresql://school:YOUR_PASSWORD@localhost:5432/school?schema=public"
TEST_DATABASE_URL="postgresql://school:YOUR_PASSWORD@localhost:5432/school_test?schema=public"
JWT_SECRET="YOUR_GENERATED_SECRET"
PORT=4000
APP_TIMEZONE="Asia/Kolkata"
CLIENT_ORIGIN="http://localhost:5173"
```

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Application database |
| `TEST_DATABASE_URL` | Test database. Its name must contain `test`, and its data is wiped on every test run |
| `JWT_SECRET` | Signs login tokens; at least 32 characters |
| `PORT` | API port. The frontend proxy expects 4000 |
| `APP_TIMEZONE` | Decides what "today" and "yesterday" mean |
| `CLIENT_ORIGIN` | Frontend origin allowed by CORS |

Special characters in a password must be URL-encoded (for example, `@` becomes `%40`). Never commit `.env` files.

### Step 5: Apply database migrations

```powershell
npm run db:migrate
```

This creates the tables from the migrations in `server/prisma/migrations/`.

### Step 6: Seed demo data

```powershell
npm run db:seed
```

**Warning:** The seed script deletes existing application data before generating demo records. Use it only with a development database.

The seed creates:
- 1 Super Admin
- 2 Teachers
- 2 Sections
- 18 Students
- Sample fee payments
- Attendance for the previous 100 days (Sundays excluded); today is left unmarked

Dates are relative to the day you run the seed.

### Step 7: Start the application

```powershell
npm run dev
```

This starts both servers. Open the application at http://localhost:5173/.

The API runs under http://localhost:4000/api. Opening the API address directly in a browser shows a "No route" message, which is expected. Press `Ctrl+C` to stop.

## Demo Login Credentials

| Role | Email | Password | Access |
|---|---|---|---|
| Super Admin | admin@school.test | Admin@123 | All admin features |
| Teacher | priya@school.test | Teacher@123 | Section A |
| Teacher | rahul@school.test | Teacher@123 | Section B |

**Development only.** These accounts are created by the seed script for local testing. Never use these passwords for a real deployment.

## API Overview

All API endpoints are under `/api`.

Protected endpoints require:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

| Method | Endpoint | Access |
|---|---|---|
| POST | `/auth/login` | Public |
| GET | `/auth/me` | Authenticated |
| GET | `/sections` | Authenticated |
| GET | `/students` | Authenticated |
| GET | `/attendance` | Admin / Assigned Teacher |
| GET | `/attendance/history` | Admin / Assigned Teacher |
| POST | `/attendance` | Admin / Assigned Teacher |
| GET | `/fees/summary` | Super Admin |
| GET | `/fees/students` | Super Admin |
| GET | `/fees/students/:id` | Super Admin |
| PUT | `/fees/students/:id` | Super Admin |
| GET | `/payments` | Super Admin |
| POST | `/payments` | Super Admin |
| GET | `/reports/fees/collected` | Super Admin |
| GET | `/reports/fees/outstanding` | Super Admin |
| GET | `/reports/fees/unpaid-students` | Super Admin |
| GET | `/reports/fees/monthly-comparison` | Super Admin |
| GET | `/reports/attendance/percentage` | Super Admin |
| GET | `/reports/attendance/absences` | Super Admin |
| GET | `/reports/attendance/section-comparison` | Super Admin |
| POST | `/chat` | Super Admin |

## Database Design

- `User`: stores admin and teacher accounts.
- `Section`: stores school sections.
- `TeacherSection`: connects teachers to their assigned sections.
- `Student`: stores student information.
- `Attendance`: stores daily attendance records.
- `StudentFee`: stores the total fee assigned to each student.
- `Payment`: stores individual payment transactions.

### Important Database Rules

- Attendance is unique per student and date.
- Saving attendance again updates the existing record.
- Money is stored as integer paise.
- Outstanding balance is calculated as total fee minus payments.
- Transactions and row locking protect fee updates and payment operations.
- Invalid overpayments and future payment dates are rejected.

## Testing

Run the automated test suite:

```powershell
npm test
```

Tests need the `school_test` database and `TEST_DATABASE_URL` from the setup steps. They apply migrations to it and wipe its data.

Build the frontend:

```powershell
npm run build
```

## Troubleshooting

| Problem | Solution |
|---|---|
| PowerShell says running scripts is disabled | Run `npm.cmd` instead of `npm`, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` if your computer's policy allows it |
| `psql` is not recognized | Use the full path shown in Step 3 |
| Prisma error `P1000` (authentication failed) | Check the user name and password in both database URLs |
| Prisma error `P1001` (cannot reach database) | Start PostgreSQL. `Get-Service postgresql*` shows the Windows service; with Docker, run `docker compose up -d` |
| `Missing DATABASE_URL` or `Missing JWT_SECRET` | Run `npm run setup:env` and check `server/.env` |
| Tests ask for `TEST_DATABASE_URL` | Set it to a database whose name contains `test` |
| Prisma client is not initialized | Run `npm run db:generate` |
| `EPERM` while generating the Prisma client | Stop the running app with `Ctrl+C`, then run the command again |
| Port 4000 is already in use | Find the process with `Get-NetTCPConnection -LocalPort 4000` and close that application |
| "Could not reach the server" in the browser | Check the terminal for an API startup error |
| Demo login fails | Run `npm run db:seed` (this replaces existing data) |
| Chat reports no attendance for yesterday | Attendance may not be marked for that day (the seed skips Sundays), or the demo data is old |

## Security

- JWT-based authentication.
- bcrypt password hashing.
- Server-side authorization.
- Section-level teacher access restrictions.
- Request validation using Zod.
- Protected admin endpoints.
- Database transactions for financial operations.
- Chat assistant uses authenticated REST APIs.
- Environment secrets excluded from Git.

## Known Limitations

- English-language chat queries only.
- The report assistant supports a defined set of intents.
- Users, students and sections cannot be created, edited or deleted through the app or the API; they come from the seed script. The API only lists sections and students.
- Login tokens cannot be revoked before they expire (8 hours); logging out only removes the token from the browser.
- Only the login endpoint is rate-limited.
- `npm audit` reports high-severity advisories in packages used by the Prisma CLI.
- Payment reversal and editing are not currently implemented.
- No holiday calendar.
- Authentication tokens are stored in localStorage.
- Reports are not paginated.
- The application is currently configured for local development.

## Future Improvements

- Student and teacher management interfaces.
- Payment reversal with audit history.
- Holiday calendar.
- CSV report exports.
- Automated browser testing and CI/CD.
- HttpOnly cookie-based authentication.
- Database-side report aggregation and pagination.

## License

This project is developed for educational and demonstration purposes.

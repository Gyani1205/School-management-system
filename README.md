# School Register – Attendance & Fee Management System

A full-stack school management application for tracking student attendance, managing fees, recording payments, and generating attendance and fee reports through a built-in AI-style report chat assistant.

Built with React, Node.js, Express, PostgreSQL, and Prisma.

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

```text
React Frontend
      |
      | HTTP + JWT
      v
Express REST API
      |
      v
Authentication & Authorization
      |
      v
Controllers
      |
      v
Services
      |
      v
Prisma ORM
      |
      v
PostgreSQL Database

Report Chat Assistant
      |
      v
Intent Parser
      |
      v
Existing REST API Endpoints
      |
      v
Attendance & Fee Reports
```

## Project Structure

```text
school-management-system/
│
├── client/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   └── utils/
│   └── package.json
│
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.js
│   ├── scripts/
│   ├── src/
│   │   ├── chat/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   └── tests/
│
├── docker-compose.yml
├── package.json
├── package-lock.json
├── README.md
└── .gitignore
```

## Prerequisites

Install the following:

- Node.js 20.19+ or Node.js 22+
- npm 10+
- PostgreSQL 14+ or Docker

## Installation & Setup

### Step 1: Clone the repository

```bash
git clone https://github.com/Gyani1205/School-management-system.git
cd school-management-system
```

### Step 2: Install dependencies

```bash
npm install
```

### Step 3: Configure environment variables

```bash
npm run setup:env
```

This creates `server/.env` with a generated JWT secret.

Verify the database configuration inside `server/.env`.

Example:

```env
DATABASE_URL="postgresql://school:YOUR_PASSWORD@localhost:5432/school?schema=public"
TEST_DATABASE_URL="postgresql://school:YOUR_PASSWORD@localhost:5432/school_test?schema=public"
JWT_SECRET="YOUR_GENERATED_SECRET"
PORT=4000
APP_TIMEZONE="Asia/Kolkata"
```

Use your own local PostgreSQL credentials. Never commit `.env` files.

### Step 4: Create PostgreSQL databases

Run the following SQL using a PostgreSQL superuser:

```sql
CREATE USER school WITH PASSWORD 'YOUR_PASSWORD' CREATEDB;
CREATE DATABASE school OWNER school;
CREATE DATABASE school_test OWNER school;
```

Make sure the credentials match your `server/.env`.

### Step 5: Apply database migrations

```bash
npm run db:migrate
```

### Step 6: Seed demo data

```bash
npm run db:seed
```

**Warning:** The seed script deletes existing application data before generating demo records. Use it only with a development database.

The seed creates:
- 1 Super Admin
- 2 Teachers
- 2 Sections
- 18 Students
- Sample fee payments
- Historical attendance records

### Step 7: Start the application

```bash
npm run dev
```

Open the frontend:

http://localhost:5173/

Backend API:

http://localhost:4000/

## Demo Login Credentials

| Role | Email | Password | Access |
|---|---|---|---|
| Super Admin | admin@school.test | Admin@123 | All admin features |
| Teacher | priya@school.test | Teacher@123 | Section A |
| Teacher | rahul@school.test | Teacher@123 | Section B |

These are development-only credentials. Change them before any production deployment.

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

```bash
npm test
```

Build the frontend:

```bash
npm run build
```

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
- No management screens for creating users, students, or sections.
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

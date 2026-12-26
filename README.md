# School Register: attendance, fees and a report chat agent

A small school web application. Teachers mark attendance for their own sections. The Super Admin manages fees and asks questions in plain English; every answer comes from the app's REST APIs and links to the matching report page.

## Features
- **Attendance:** mark Present/Absent by section and date, edit a saved date, browse history, report by date range.
- **Fees:** set each student's total fee, record payments, see balances and history, search and filter.
- **Chat agent (Super Admin only):** fee and attendance questions, date phrases, breakdowns, shareable report links.
- **Roles:** JWT login, bcrypt hashes, all permissions enforced on the server. No public registration.

## Technology stack
React 19, React Router, Axios, Tailwind CSS, Vite · Node.js, Express 5, Zod · PostgreSQL, Prisma 6 (with the `pg` driver adapter) · Node's built-in test runner and Supertest.

## Architecture
```
React app ──HTTP + JWT──▶ routes ─▶ middleware (auth, role, section, validation) ─▶ controllers ─▶ services ─▶ Prisma ─▶ PostgreSQL
                            ▲
Chat agent: parser ─▶ apiClient ┘   (calls the same REST endpoints with the caller's token)
```

## Folder structure
```
client/src        api, context, components, pages, utils
server/prisma     schema.prisma, migrations, seed.js
server/src        config, middleware, validators, routes, controllers, services, chat, utils
server/tests      parser.test.js, api.test.js
```

## Prerequisites
Node.js 20.19+ (or 22+), npm 10+, PostgreSQL 14+ (or Docker).

## PostgreSQL setup
With Docker: `docker compose up -d`

Or with a local PostgreSQL, run in `psql` as a superuser:
```sql
CREATE USER school WITH PASSWORD 'school' CREATEDB;
CREATE DATABASE school OWNER school;
CREATE DATABASE school_test OWNER school;   -- used only by tests
```
With Docker, create the test database once: `docker compose exec postgres createdb -U school school_test`

## Environment variables
`npm run setup:env` creates `server/.env` with a random JWT secret.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Development database |
| `TEST_DATABASE_URL` | Test database. Name must contain `test`; it is wiped by every test run |
| `JWT_SECRET` | Token signing key, at least 32 characters |
| `PORT` | API port (default 4000; the Vite proxy expects 4000) |
| `APP_TIMEZONE` | Decides what "today" means (default `Asia/Kolkata`) |
| `CLIENT_ORIGIN` | Allowed browser origin for CORS |

## Install, migrate, seed, run
```bash
npm install          # also generates the Prisma client
npm run setup:env    # then check DATABASE_URL in server/.env
npm run db:migrate
npm run db:seed      # WIPES the database and loads demo data
npm run dev          # API on :4000, web app on http://localhost:5173
```
Tests: `npm test`. Production build of the web app: `npm run build`.

Seed data is dated relative to the day you run it: attendance for the previous 100 days (Sundays off), today left unmarked. Re-seed if the data is old.

## Demo logins
| Role | Email | Password | Sections |
|---|---|---|---|
| Super Admin | admin@school.test | Admin@123 | all |
| Teacher | priya@school.test | Teacher@123 | Section A |
| Teacher | rahul@school.test | Teacher@123 | Section B |

## API endpoints
All are under `/api`. All except login need `Authorization: Bearer <token>`. Dates are `YYYY-MM-DD`; money is in rupees. Errors look like `{ "error": "message" }` (400, 401, 403, 404, 409).

| Method and path | Access | Input |
|---|---|---|
| POST `/auth/login` | public | `email, password` |
| GET `/auth/me` | any | |
| GET `/sections` | any (teachers: assigned) | |
| GET `/students` | any (teachers: assigned) | `sectionId?, search?` |
| GET `/attendance` | admin, assigned teacher | `sectionId, date` |
| GET `/attendance/history` | admin, assigned teacher | `sectionId` |
| POST `/attendance` | admin, assigned teacher | `sectionId, date, records[{studentId,status}]` |
| GET `/fees/summary` | admin | |
| GET `/fees/students` | admin | `sectionId?, search?` |
| GET `/fees/students/:id` | admin | |
| PUT `/fees/students/:id` | admin | `totalFee` |
| GET `/payments` | admin | `sectionId?, studentId?` |
| POST `/payments` | admin | `studentId, amount, paidOn` |
| GET `/reports/fees/collected` | admin | `startDate, endDate, sectionId?` |
| GET `/reports/fees/outstanding` | admin | `sectionId?` |
| GET `/reports/fees/unpaid-students` | admin | `sectionId?` |
| GET `/reports/fees/monthly-comparison` | admin | `asOf?, sectionId?` |
| GET `/reports/attendance/percentage` | admin | `startDate, endDate, sectionId?` |
| GET `/reports/attendance/absences` | admin | `startDate, endDate, sectionId?` |
| GET `/reports/attendance/section-comparison` | admin | `startDate, endDate` |
| POST `/chat` | admin | `message, pending?` |

## Database design
- `User` (role `SUPER_ADMIN` or `TEACHER`) ↔ `Section` through `TeacherSection`.
- `Section` → many `Student`.
- `Attendance`: unique on `(studentId, date)`; saving again upserts. Date column has no time, so timezones cannot move it.
- `StudentFee`: one per student. `Payment`: many per student.
- Money is stored as integer paise. Balances are never stored: always total fee minus the sum of payments.
- Payments and fee edits lock the student's fee row inside a transaction, so simultaneous requests cannot overpay.
- Payments above the balance, fees below the amount already paid, and future dates are rejected.

## How the chat agent works
1. `chat/parser.js` finds the topic, section and intent. `chat/dateParser.js` turns date words into exact start and end dates.
2. `chat/intents.js` calls a report endpoint through `chat/apiClient.js`, using the signed-in user's own token.
3. The answer is worded from the API response only, with a link carrying the same filters. "Where this came from" in the UI shows the exact API calls.

The folder imports nothing from Prisma or the services; a test enforces this.

**Date rules** (relative to today in `APP_TIMEZONE`):

| Phrase | Meaning |
|---|---|
| last N days / weeks / months | rolling period ending today |
| last week / last month | previous Monday–Sunday / previous calendar month |
| this week / this month | start of the period up to today |
| December | the most recent December that has started |
| 1 to 10 December, 05/11/2026 (day/month/year), since 1 November | as written; no year means the most recent occurrence |
| this month vs last month | month to date against the full previous month |

**Not guessing:** if a question contains a word the parser cannot account for ("cash", "quarter", "above 5000"), lacks a required period, or mixes fees with attendance, it asks instead of answering. Off-topic questions get a list of what it can do. Clarifications and refusals carry no link because there is no report to show.

## Why PostgreSQL
The data is relational and the key rules belong in the database: a unique constraint on student and date, foreign keys between students, sections and payments, and transactions with row locks for payments.

## Why a rule-based agent
The supported questions form a small, well-defined set. Rules give the same result every time, can be tested against a fixed "today", need no API key or network, send no student data to a third party, and cannot invent numbers. No LLM (Gemini or other) is integrated. The trade-off is narrower understanding: unusual phrasing gets a request to rephrase.

## Current limitations
- English only. No conversation memory beyond completing a missing date period.
- Month-on-month comparison is fees only. No ranking of individual students.
- Outstanding and unpaid reports show the position now, so an old link shows current figures. A collected or attendance link keeps its dates, but reflects later corrections.
- No screens to manage users, students or sections (use the seed). Payments cannot be edited or reversed.
- No holiday calendar; percentages use only marked entries.
- The token is kept in `localStorage`; an HttpOnly cookie would be safer against script injection.
- `npm audit` reports advisories in the Prisma command-line tool's dependencies (`effect`, `deepmerge-ts`); the suggested fix is a major upgrade.
- Set up for local use. Report endpoints aggregate in memory and are not paginated.

## With one more week
Payment reversal with an audit trail; management screens for students and teachers; holiday calendar; CSV export; optional LLM fallback that only maps wording to the existing intents; browser tests and CI; HttpOnly cookie sessions; pagination and database-side aggregation.

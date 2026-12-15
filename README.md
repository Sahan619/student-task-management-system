# Student Task Management System

An existing React/Vite, Express, and MySQL application for managing personal
academic tasks. The frontend calls the Express API through `/api`; task routes
require a JWT, and every task query is scoped to the authenticated user.

## Architecture

- `client/` contains the React single-page application, task UI, and Vite
  development proxy.
- `server/` contains the Express app, JWT middleware, authentication/task
  routes, and MySQL connection.
- `database/init.sql` initializes the `student_task_management` database.
  `users.email` is unique; `tasks.user_id` references `users.id` with cascade
  deletion. MySQL also creates the index required by that foreign key.
- `docker-compose.yml` runs MySQL, the API, and the Nginx-served production frontend. The named
  `mysql_data` volume preserves database records.

## Authentication and API

Register with `POST /api/auth/register` using `{ "name", "email", "password" }`.
Passwords are hashed with bcrypt; duplicate email returns `409`. Login with
`POST /api/auth/login` using `{ "email", "password" }` and receive a one-hour
JWT and user object. Send the token as `Authorization: Bearer <token>` to
protected task routes. Missing, invalid, or expired tokens are rejected with
`401`. Frontend logout removes the token and user from local storage; an
expired session is also cleared on the next protected request.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Register a user |
| `POST` | `/api/auth/login` | Authenticate and issue a JWT |
| `GET` | `/api/tasks` | List the signed-in user's tasks |
| `POST` | `/api/tasks` | Create a task |
| `PUT` | `/api/tasks/:id` | Update supplied task fields (including completion) |
| `DELETE` | `/api/tasks/:id` | Delete a task |

Task listing optionally accepts `status=all|pending|completed`,
`priority=all|Low|Medium|High`, `search=<title text>`, and
`sort=id-desc|deadline-asc|deadline-desc|created-asc|created-desc`. The default
response remains an array of task records. Task priorities are `Low`, `Medium`,
and `High`; deadlines use `YYYY-MM-DD`.

## Environment

Use placeholders only in examples. Keep real credentials out of Git:

- Root `.env.example` documents Compose settings. Copy it to root `.env` and
  replace the placeholders before running Compose.
- `server/.env.example` documents local API settings. Copy it to
  `server/.env` and configure the local MySQL host, port, user, and password.
- `JWT_SECRET` must be a long random value. Do not reuse the example value.
- `CORS_ORIGIN` is a comma-separated allowlist; local Vite origins are the
  defaults.

The Compose database is reachable on host port `3308`; a locally running API
should use `DB_HOST=127.0.0.1` and `DB_PORT=3308` when connecting to that
database. Inside Compose, the API connects to the `database` service on port
`3306`.

## Run locally

Start MySQL with an existing compatible database/schema, or use the Compose
database service. Copy `server/.env.example` to `server/.env`, set the database
settings, then start the API and frontend in separate terminals:

```powershell
cd server
npm install
npm start
```

```powershell
cd client
npm install
npm run dev
```

The API listens on port `5000`; Vite listens on `5173` and proxies `/api` to
`http://localhost:5000`. The same commands work in Ubuntu shells.

## Run with Docker Compose

Copy root `.env.example` to `.env`, use a database password consistent with
the current `mysql_data` volume, and set a private JWT secret. For a fresh
Docker development instance, you may use these commands instead of creating
the file:

```powershell
$env:MYSQL_ROOT_PASSWORD = "<your database password>"
$env:JWT_SECRET = "<your long random JWT signing secret>"
docker compose up --build
```

```sh
export MYSQL_ROOT_PASSWORD='<your database password>'
export JWT_SECRET='<your long random JWT signing secret>'
docker compose up --build
```

Open `http://localhost:5174`. Compose health-checks MySQL and the API before starting the frontend. It maps MySQL to host port `3308`, the API to `5001`, and Nginx to `5174`. Nginx serves the built React application and proxies `/api` to the `backend` service. The database initialization script only applies to a new MySQL
data directory; existing volumes are retained and are never reset by these
instructions.

The backend Dockerfile installs production dependencies and starts Express.
The frontend Dockerfile uses a multi-stage build and serves compiled assets with Nginx instead of a development server. Each build context excludes local dependencies,
generated output, and environment files.

## Verify

Run the checks from the repository root:

```sh
npm --prefix server test
npm --prefix client test
npm --prefix client run lint
npm --prefix client run build
```

The backend tests exercise registration/login behavior and task validation,
filtering, CRUD, and user-specific authorization with an isolated database
stub. To verify persistence and container health against a real database, run
Compose with credentials configured for the current database volume and inspect
the API/DB logs.

## Dashboard and deadlines

- The dashboard fetches the signed-in user's actual tasks and shows total, completed, pending and overdue counts plus a completion ring.
- Deadline watch shows overdue items and tasks due today or within seven calendar days. Click dashboard cards to open matching filters.
- Task search includes descriptions, and tasks have priority/status chips, delete confirmation and disabled mutation controls during saves.
- No database schema migration is needed.

## Deployment health

`GET /api/health` checks that Express is responding; `GET /api/ready` returns 200 only when the database query succeeds (503 otherwise). For Compose, run `docker compose up -d --build --wait --wait-timeout 120` and open `http://localhost:5174`. Check `http://localhost:5174/api/ready` and `docker compose ps`. Jenkins runs the backend tests, frontend lint, frontend tests and production build before publishing and deploying the images. Use Docker Compose v2 with `--wait` support.

**Security:** the original root environment example contained specific credential values. If those were used in a real environment, rotate the MySQL password using the database's account-management procedure and update Jenkins credentials; rotate the JWT signing secret (which invalidates existing sessions). Do not simply change the environment password for an existing database volume. Do not delete the existing volume. Use HTTPS and restrict database/API port exposure before a public deployment.

## Expanded student planner

Open **Planner** after signing in. It contains My tasks, Calendar, Kanban board, Reminders, Focus timer, Reports and Settings. Subject names are saved on tasks and can be reused from the subject suggestions. Task stages, repeat schedules and checklists are stored in MySQL. Moving a repeating task to Completed creates one next occurrence from its scheduled date (daily/weekly/monthly; monthly dates are clamped to the last valid day). New occurrences start with an unchecked checklist. Reopening and recompleting a task does not create duplicates.

Profile preferences are account-specific. Browser alerts require permission and only run while the workspace is open; this is not a background push or email service. The timer restores its local state when reopened and records a completed focus session once, including after a refresh. Reports cover the latest seven calendar days; older completed tasks without timestamps and deleted tasks are not counted as completed activity. CSV exports all tasks with formula-safe escaping. Reports includes a print-friendly PDF export (choose Save as PDF in the browser print dialog).

### Database upgrade

Back up your database before upgrading. Start `node server.js` (or rebuild Compose) using your existing `.env` and database volume. The server performs an additive migration before listening. The database account needs CREATE, ALTER, SELECT and UPDATE permissions as well as normal CRUD. The migration adds missing columns and imports old `due_date`/`status` values only when their replacement columns are new. If you previously added those columns manually, the migration deliberately does not overwrite their current values. It retains legacy columns, users and tasks; never run `docker compose down -v` to upgrade. New Docker volumes use the expanded `database/init.sql` schema.

### Administrator dashboard

Administrator access is disabled unless explicitly configured on the server. Find the ID of a trusted, already registered account using `SELECT id, name, email FROM users;` in MySQL Workbench. Add `ADMIN_USER_IDS=6` (replace 6 with the actual ID; comma-separated IDs supported) to `server/.env` for local Node development, or the root `.env` for Compose. Restart/rebuild and sign in. The Admin tab shows aggregate counts, not private student task content. The API checks the configured IDs and the authenticated database account on every administrator request. Never configure an ID for an untrusted account.

### Validation

Run `npm --prefix server test`, `npm --prefix client test`, `npm --prefix client run lint`, and `npm --prefix client run build` after dependencies are installed. GitHub Actions validation (when enabled) runs these checks and the isolated MySQL migration/API smoke test. Do not run the smoke script on your real database: it requires an empty database named `student_task_ci`. The full build, real MySQL migration, browser rendering and Docker/Jenkins deployment must pass before merging the release.

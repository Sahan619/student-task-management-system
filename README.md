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
- `docker-compose.yml` runs MySQL, the API, and the Vite frontend. The named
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

The Compose database is reachable on host port `3307`; a locally running API
should use `DB_HOST=127.0.0.1` and `DB_PORT=3307` when connecting to that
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

Open `http://localhost:5173`. Compose health-checks MySQL before starting the
API. It maps MySQL to host port `3307`, the API to `5000`, and Vite to `5173`.
The Vite proxy uses the Compose service name `backend` from inside its
container. The database initialization script only applies to a new MySQL
data directory; existing volumes are retained and are never reset by these
instructions.

The backend Dockerfile installs production dependencies and starts Express.
The frontend Dockerfile installs dependencies, builds the Vite assets, and
starts the Vite server. Each build context excludes local dependencies,
generated output, and environment files.

## Verify

Run the checks from the repository root:

```sh
npm --prefix server test
npm --prefix client run lint
npm --prefix client run build
```

The backend tests exercise registration/login behavior and task validation,
filtering, CRUD, and user-specific authorization with an isolated database
stub. To verify persistence and container health against a real database, run
Compose with credentials configured for the current database volume and inspect
the API/DB logs.

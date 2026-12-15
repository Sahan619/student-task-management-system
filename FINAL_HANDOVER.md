# Final handover - Student Task Management System

## What changed

- Refreshed the landing page, navigation, favicon, typography, footer and responsive layouts, retaining the green visual identity.
- Added a live authenticated dashboard with real completion counts, progress ring, overdue items and seven-day deadline watch. Dashboard links apply matching task filters.
- Enhanced task list search, deadline filters, priority/status labels, delete confirmation and duplicate-action prevention.
- Kept existing authentication endpoints, task CRUD endpoints, database tables, Docker image names, Jenkins credentials IDs and Compose host ports (5174, 5001, 3308).
- Switched the Docker frontend from the Vite development server to an Nginx static production build; added health/readiness endpoints, container health checks and database pooling.
- Added frontend logic tests and Jenkins lint/test/build gates. Corrected README port documentation and removed hard-coded example credentials.

## Verification actually performed

- Four frontend unit tests passed using Node's built-in test runner.
- JavaScript/JSX parser validation passed across all client source, tests and server JavaScript files.
- Compose YAML parsed successfully.
- Not verified: backend test suite, frontend ESLint/build, Docker/Jenkins deployment, live database and browser rendering. npm package downloads could not resolve the npm registry in the editing environment, and Docker is not installed here. Run the following locally before merging.

## Local verification and deployment

1. Keep your existing `.env` file, database volume and Jenkins credentials. Do not run `docker compose down -v`.
2. Run from the repository root:

```powershell
npm --prefix server ci
npm --prefix client ci
npm --prefix server test
npm --prefix client test
npm --prefix client run lint
npm --prefix client run build
docker compose up -d --build --wait --wait-timeout 120
```

3. Open http://localhost:5174 and check http://localhost:5174/api/ready (expected JSON `{"status":"ready"}`).
4. Register a test user, log in, create tasks with past/today/future deadlines and different priorities, mark one complete, edit one, check dashboard statistics and filters, confirm deletion, log out, and log in again. Check a second user cannot see the first user's tasks. Test a narrow browser viewport. Check persistence after a container restart.
5. Review the Git diff and pull request before merging. The changes are based on the uploaded ZIP and the matching GitHub main branch.

## Remaining production considerations

Use HTTPS for public deployments; restrict external database/API access; use a dedicated least-privilege database account rather than root; evaluate login rate limits, secret rotation, backups, and monitoring. The existing app uses local-storage JWTs and has not been penetration-tested. The old example credentials should be treated as exposed if they were in use. Database credential rotation is a separate operation on existing MySQL accounts, not a volume reset. Do not paste real secrets into issues or commits.

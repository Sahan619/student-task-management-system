# Expanded release handover

## Features

Calendar deadlines, three-stage drag-and-drop Kanban, light/dark theme, module categories, account profile and settings, deadline reminders, Pomodoro focus and break timer, seven-day productivity reports, daily/weekly/monthly recurrence, persisted task checklists, CSV and print-to-PDF export, and an explicitly authorized aggregate administrator dashboard. Existing task CRUD, authentication, Docker and Jenkins are retained.

## Local setup (PowerShell)

1. Back up MySQL and keep your existing `server/.env` and root `.env`. Never remove database volumes for an upgrade.
2. From the repository root: `git pull origin feature/professional-release`. Install with `npm --prefix server ci` and `npm --prefix client ci` if needed.
3. In terminal 1 run `cd server` then `npm start`. The server migrates the schema before listening on port 5000. In terminal 2 run `cd client` then `npm run dev`. Open http://localhost:5173 and sign in.
4. For Docker Desktop instead: `docker compose up -d --build --wait --wait-timeout 120`, then open http://localhost:5174. Check `/api/ready`. Use one running method at a time.
5. To enable the admin tab, configure trusted existing account IDs in `ADMIN_USER_IDS` in the appropriate `.env` (see README). Default: no administrators.

## Acceptance checks

- Existing account and tasks still load; restart server twice without replaying legacy fields. Register a second account and confirm data is private.
- Create a task with subject, deadline, high priority and checklist. Edit, search, filter, check items and delete; dashboard counts update.
- Select a date in Calendar and create a task. Move it among Kanban columns by drag/drop and keyboard-accessible status selection.
- Complete a repeating task; check that one next instance appears with a later deadline and unchecked checklist. Reopening and completing again must not create duplicates.
- Save dark theme, name, reminder window and timer preferences. Refresh to verify persistence. Browser notifications require permission and an open workspace.
- Configure a one-minute focus session; check recorded minutes in Reports and refresh. Export CSV; open Reports and select Print / Save PDF.
- Confirm admin tab is hidden for ordinary users and direct API requests return 403. Check aggregate dashboard with an explicitly configured administrator.
- Run frontend and backend tests, lint/build, and live MySQL/Docker/Jenkins verification before merging. The editing environment cannot resolve the npm registry and lacks Docker/MySQL, so no claim of successful production deployment is made.

## Security and deployment notes

Use HTTPS for public deployments, restrict database/API port access, use a least-privilege DB account with the migration privileges required at startup, and rotate old exposed example credentials if used. Admin permissions are not self-assigned by registration or client settings. Keep real secrets out of Git. No new npm dependencies were introduced.

# Shiftly: Workforce Management

Shiftly is a full-stack workforce-management app for shift-based teams, inspired by Deputy. It covers:

- Scheduling and a time clock
- Timesheets and attendance
- Leave
- Tasks and a team newsfeed
- People, locations and teams
- Reports and settings

Several companies can use one deployment, and each company's data is kept strictly separate.

```
workforce_frontend/
├── frontend/   React 19 + Vite + Tailwind CSS (JSX), talks to the API with Axios
└── server/     Node.js + Express 5 + Sequelize + PostgreSQL (Neon) REST API
```

All data lives in PostgreSQL. The frontend keeps no data in `localStorage`. Login uses a JWT stored in an **HTTP-only cookie**.

---

## 1. Requirements

- Node.js **20+** (tested on Node 24) and npm
- A PostgreSQL database. [Neon](https://neon.tech) is recommended; the free tier is enough.
- Optional: SMTP credentials for sending email (Gmail app password, Mailtrap, Resend, SendGrid, Postmark, and so on)

## 2. Create the Neon database

1. Sign in at <https://console.neon.tech> and create a project.
2. Open **Dashboard → Connect** and copy the connection string. It looks like
   `postgresql://user:password@ep-xxx-123456.us-east-2.aws.neon.tech/neondb?sslmode=require`.
   - For production, choose the **pooled** connection string (its host contains `-pooler`).
3. Keep that string private. It goes only into `server/.env`.

## 3. Configure the backend

```bash
cd server
npm install
cp .env.example .env      # skip if .env already exists
```

Edit `server/.env`:

| Variable | What to put there |
|---|---|
| `PORT` | `4000` |
| `NODE_ENV` | `development` locally, `production` when deployed |
| `DATABASE_URL` | Your Neon connection string |
| `DB_SSL` | `true` for Neon. Use `false` only for a local Postgres without SSL. |
| `JWT_SECRET` | A long random string. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `JWT_EXPIRES_IN` | How long a login lasts, e.g. `7d` |
| `CLIENT_URL` | The frontend URL, e.g. `http://localhost:5199`. Separate several URLs with commas. |
| `COOKIE_SAMESITE`, `COOKIE_DOMAIN` | Leave empty unless you need to override them (see Deployment) |
| `TRUST_PROXY` | `true` behind a hosting proxy (Render, Railway, Fly, Heroku…) |
| `RATE_LIMIT_AUTH` / `RATE_LIMIT_EMAIL` / `RATE_LIMIT_API` | Per-IP limits. Defaults: 20 failed logins per 15 min, 10 emails per 10 min, 1200 requests per min. |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASSWORD`, `EMAIL_FROM` | SMTP settings (see Email) |

Check the connection, create the tables, and optionally load demo data:

```bash
npm run db:check     # verifies DATABASE_URL and lists the existing tables
npm run db:migrate   # creates the tables (safe to run again: applied migrations are skipped)
npm run db:seed      # optional: demo company "Bluebird Hospitality Group"
```

Demo logins created by the seed. The password is `demo1234` unless you set `SEED_DEMO_PASSWORD`.

| Role | Email |
|---|---|
| Admin | `demo@shiftly.app` |
| Manager | `priya.shah@bluebird.example` |
| Employee | `marcus.lee@bluebird.example` |

## 4. Configure the frontend

```bash
cd frontend
npm install
cp .env.example .env      # skip if .env already exists
```

`frontend/.env`:

```
VITE_API_URL=http://localhost:4000/api
VITE_ENABLE_DEMO=true     # shows the "Explore with the demo account" button
```

Only `VITE_*` variables reach the browser, and they contain no secrets.

## 5. Run it

Use two terminals:

```bash
cd server && npm run dev        # API on http://localhost:4000 (restarts on file changes)
cd frontend && npm run dev      # App on http://localhost:5199
```

Open <http://localhost:5199>, then either sign up, which creates a new company, or use a demo login.

- **"Port 4000 is already in use"**: another program is using port 4000. Stop it, or set `PORT=4001` in `server/.env` and `VITE_API_URL=http://localhost:4001/api` in `frontend/.env`.
- **Frontend port:** Vite always runs on port 5199. That port must match `CLIENT_URL`, or CORS and cookies will fail.

### Useful backend scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `npm start` | Start the API (with or without file watching) |
| `npm run db:check` | Test the database connection |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:migrate:status` | List applied and pending migrations |
| `npm run db:migrate:undo` | Roll back the last migration. **This drops its tables.** It is refused in production unless you add `--force`. |
| `npm run db:seed` | Create the demo company. Does nothing if it already exists. Refused in production unless `ALLOW_DEMO_SEED=true`. |

---

## 6. How authentication works

1. **Sign up** (`POST /api/auth/register`). One transaction creates:
   - the company, with a unique company ID such as `SHF-7KQ2MD`
   - the user account, with the password hashed by bcrypt
   - the user's ADMIN employee profile
   - a 6-digit email verification code. The server stores only an HMAC of the code. It expires after 10 minutes and allows 5 attempts.
2. **Verify email** (`POST /api/auth/verify-email`). A correct code marks the account verified and signs the user in.
3. **Log in** (`POST /api/auth/login`). The server sets the `shiftly_token` cookie, which is HTTP-only, `Secure` in production, and `SameSite`. JavaScript can't read the token, and it is never placed in `localStorage`.
4. **Session restore.** On page load the app calls `GET /api/auth/me`, so refreshing the page keeps you signed in.
5. **Log out** (`POST /api/auth/logout`) clears the cookie.
   - Changing or resetting a password bumps a token version, which signs out every other session.
6. **Forgot password.** The server emails a one-time reset link valid for 1 hour, at `/reset-password?token=…`.
7. **Invites.** An admin or manager can invite an employee by email. The employee sets a password at `/accept-invite?token=…`.

**Roles and permissions.** Every employee has an access level: ADMIN, MANAGER or EMPLOYEE. Each company can change what each level may do under **Settings → Permissions**:

- edit the schedule
- approve timesheets
- approve leave
- manage people
- view reports
- manage settings

The backend enforces every permission on every request. Hiding buttons in the UI is only for convenience. Some rules always apply:

- Employees see only published shifts, their own timesheets, and colleagues' approved leave (with the details hidden). They never see pay rates.
- Only admins can create other admins.
- The last admin can't be removed or demoted.

**Company isolation.** The company and user are always taken from the verified login cookie, never from request data. Every query is scoped to the company. An ID that belongs to another company returns 404, and referencing another company's location, team or role returns 400 `INVALID_REFERENCE`.

**CSRF.** Requests that change data must send `X-Requested-With: XMLHttpRequest`. The shared Axios instance adds this header automatically. Other websites can't add it because of the CORS rules.

## 7. Email

Email uses Nodemailer over SMTP. Fill in all five `EMAIL_*` variables. Example for Gmail, which needs an app password:

```
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=you@gmail.com
EMAIL_PASSWORD=your-16-char-app-password
EMAIL_FROM="Shiftly <you@gmail.com>"
```

Port 465 uses implicit TLS. Other ports use STARTTLS.

**When email is not configured**, the API still runs:

- Responses say clearly that the email was **not** sent (`emailSent: false` plus a message). The UI shows that message.
- In development only, the verification code or link is printed in the **server console** so you can keep testing.
- In production, nothing is printed.
- The API never claims an email was sent when it wasn't.

The server sends these emails: verification codes, password-reset links, invitations, and leave decisions.

## 8. API reference

Base URL: `/api`.

- Responses look like `{ "success": true, "data": …, "meta": { page, limit, total, totalPages } }`.
- Errors look like `{ "success": false, "error": { "message", "code", "details"? } }`.
- List endpoints accept `page`, `limit` (up to 500), `search` and `sort` (e.g. `sort=-date,start`), plus the filters listed below.

| Area | Endpoints |
|---|---|
| Health | `GET /health` checks the API and the database. No login needed. |
| Auth | `POST /auth/register`, `/auth/verify-email`, `/auth/resend-otp`, `/auth/login`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/accept-invite`, `/auth/change-password` · `GET /auth/me` |
| Company | `GET /companies/current`, `PATCH /companies/current` |
| Settings | `GET /settings` · `PATCH /settings/organization`, `/settings/permissions`, `/settings/leave-entitlements`, `/settings/notifications` |
| Employees | `GET /employees` (filters: `locationId`, `teamId`, `roleId`, `accessLevel`, `status`) · `GET /employees/:id` · `POST /employees` · `PATCH /employees/:id` · `DELETE /employees/:id` · `POST /employees/:id/invite` |
| Locations | `GET`/`POST /locations` · `GET`/`PATCH`/`DELETE /locations/:id` |
| Teams / Roles | `GET`/`POST /teams` and `/roles` · `PATCH`/`DELETE /teams/:id` and `/roles/:id` |
| Shifts | `GET /shifts` (filters: `from`, `to`, `employeeId`, `locationId`, `published`, `open`) · `POST /shifts` · `GET`/`PATCH`/`DELETE /shifts/:id` · `POST /shifts/publish` · `POST /shifts/copy-week` |
| Timesheets | `GET /timesheets` (filters: `from`, `to`, `employeeId`, `status`) · `POST /timesheets` · `GET`/`PATCH`/`DELETE /timesheets/:id` · `POST /timesheets/:id/approve`, `/timesheets/:id/reject`, `/timesheets/bulk-status` |
| Time clock | `GET /time-clock/status` · `POST /time-clock/clock-in`, `/time-clock/break/start`, `/time-clock/break/end`, `/time-clock/clock-out` |
| Attendance | `GET /attendance/today` |
| Leave | `GET /leave` · `GET /leave/balances` · `POST /leave` · `POST /leave/:id/cancel` · `POST /leave/:id/review` |
| Tasks | `GET`/`POST /tasks` · `PATCH`/`DELETE /tasks/:id` |
| Newsfeed | `GET`/`POST /posts` · `DELETE /posts/:id` · `PATCH /posts/:id/pin` · `POST /posts/:id/like` · `POST /posts/:id/comments` · `DELETE /posts/:id/comments/:commentId` |
| Notifications | `GET /notifications` · `POST /notifications/read-all` |
| Dashboard | `GET /dashboard` |
| Reports | `GET /reports/summary?from=&to=&locationId=` |
| Demo | `POST /demo/reset` resets the demo company only. Admin only. |

## 9. Deployment

Deploy the frontend and backend separately, both over **HTTPS**.

### Backend

Use any Node host: Render, Railway, Fly.io, a VPS, and so on.

1. Root directory: `server/`. Build command: `npm ci`. Start command: `npm run db:migrate && npm start`.
   - Migrations are additive and refuse to run over tables that already exist, so no data is deleted.
   - Never run `db:migrate:undo` against production.
2. Environment variables:
   - `NODE_ENV=production`
   - `DATABASE_URL`: Neon **pooled** URL
   - `JWT_SECRET`: 32 characters or more, different from development
   - `CLIENT_URL=https://your-frontend.example.com`
   - `TRUST_PROXY=true`
   - the `EMAIL_*` values
   - Don't set `PORT` if the host provides one.
3. Cookies:
   - With the defaults, production uses `SameSite=None; Secure`, which works when the frontend and API are on different domains.
   - If both share a parent domain (`app.example.com` and `api.example.com`), you can set `COOKIE_SAMESITE=lax`.
4. Health check path: `/api/health`.
5. Production behaviour:
   - Errors never include stack traces.
   - Logs are structured JSON (pino), with secrets redacted.
   - `SIGTERM` triggers a graceful shutdown that closes the HTTP server and the DB pool.

### Frontend

Use any static host: Vercel, Netlify, Cloudflare Pages, S3 with CloudFront, and so on.

1. Root directory: `frontend/`. Build command: `npm ci && npm run build`. Output folder: `dist/`.
2. Environment variables at **build** time:
   - `VITE_API_URL=https://your-api.example.com/api`
   - `VITE_ENABLE_DEMO=false`, unless you seeded a public demo
3. Add a single-page-app fallback so every route serves `index.html`.
   - Netlify: `/* /index.html 200`
   - Vercel: a rewrite to `/index.html`

### Deploying both on Vercel (recommended setup)

Create **two Vercel projects** from the same repository.

The frontend project proxies `/api/*` to the backend, so the browser only ever talks to the frontend's domain. That keeps the login cookie first-party. Without the proxy, Safari blocks the cookie, because two `*.vercel.app` domains count as different sites.

**1. Backend project**
- Root Directory: `server`
- Framework Preset: `Other`
- Leave the build and output settings empty. `server/api/index.js` and `server/vercel.json` are already set up.
- Environment variables:
  - `NODE_ENV=production`
  - `DATABASE_URL`: Neon **pooled** URL
  - `JWT_SECRET`
  - `CLIENT_URL=https://YOUR-FRONTEND.vercel.app`
  - `COOKIE_SAMESITE=lax`
  - the `EMAIL_*` values
- Don't set `TRUST_PROXY`. It turns on automatically on Vercel.
- Deploy, then open `https://YOUR-API-PROJECT.vercel.app/api/health`. It should show `"database": "connected"`.

**2. Run the migrations** from your computer against Neon. Vercel has no start command where they could run.
- Run `cd server && npm run db:migrate` with `server/.env` pointing at the production database.
- Repeat this whenever a new migration is added.

**3. Frontend project**
- In `frontend/vercel.json`, replace `YOUR-API-PROJECT.vercel.app` with your backend's domain, then commit.
- Root Directory: `frontend`. Framework Preset: `Vite`. Vercel fills in the build command and output folder.
- Environment variables:
  - Don't set `VITE_API_URL`. Production builds call `/api` on the same domain, and the proxy forwards it.
  - Set `VITE_ENABLE_DEMO=false` unless you seeded a demo company.
- `vercel.json` also sends every page route to `index.html`, so refreshing `/schedule` works.

**Serverless notes**
- Each function instance keeps at most 3 database connections, which is why the Neon pooled URL matters.
- Rate limits are counted per instance, so they are looser than on a single server.
- Graceful shutdown (`server.js`) isn't used on Vercel.

### Neon tips

- Use the pooled connection string for the app. The API also keeps its own small pool (max 10 connections).
- Take a branch or backup in Neon before running new migrations against production.

## 10. Design notes

- **No Socket.io:** nothing in the app needs push updates. Notifications refresh every 60 seconds.
- **No Multer:** the app has no file uploads.
- **Data loading:** shifts and timesheets load for about 12 weeks either side of today. Moving further in the schedule or timesheets fetches more from the API automatically.
- **Server-side rules:** all times (clock-in, lateness, "today") are calculated on the server in the company's time zone. The database enforces the critical rules:
  - one open timesheet per employee, so double clock-in is impossible
  - unique emails, so concurrent sign-ups are safe
  - unique names per company
  - checks on pay rates and dates

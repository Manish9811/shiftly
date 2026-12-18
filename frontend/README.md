# Shiftly frontend

React 19 (JSX) + Vite + Tailwind CSS v4 + React Router. All data comes from the Shiftly API in [`../server`](../server) through one shared Axios instance.

Full setup, API reference and deployment guide: [root README](../README.md).

```bash
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:4000/api
npm run dev              # http://localhost:5199 (the backend must be running)
npm run build            # production build → dist/
```

## Pages

| Page | Highlights |
| --- | --- |
| **Dashboard** | KPI cards, upcoming shifts, alerts, weekly hours, recent activity. All figures come from `GET /api/dashboard`. |
| **Schedule** | Week and day views, grouping and filters, create/edit/duplicate/delete shifts, drag and drop, open shifts, draft/publish, copy last week |
| **Time Clock** | Clock in/out and breaks. The server records the time in the company's time zone. |
| **Timesheets** | Attendance vs. schedule, pay periods, bulk or single approve/reject, editable detail page with change history |
| **Leave** | Balances, requests with server-side overlap and balance checks, approvals (with the option to release overlapping shifts), team history |
| **Tasks** | Kanban board and list view |
| **Newsfeed** | Posts, likes, comments, pinned posts |
| **People** | Server-side search, filters and pagination; profiles; invite by email; deactivate/reactivate |
| **Locations & teams** | Locations, teams and roles. Deleting anything still in use is blocked by the API. |
| **Reports** | Summaries from `GET /api/reports/summary`, chart/table views, CSV export |
| **Settings** | Profile, password, organization (including the company ID), notifications, permission matrix, demo reset (demo company only) |
| **Auth** | Sign up (creates a company), email OTP verification, login, forgot/reset password, accept invite |

## How data flows

- `src/services/api.js` is the single Axios instance.
  - It uses `withCredentials`, so the HTTP-only auth cookie is sent with every request.
  - It sets the CSRF header.
  - It unwraps the `{ success, data, meta }` envelope and turns errors into `ApiError` (message, status, code).
- `AuthContext` restores the session on load with `GET /auth/me`.
  - Tokens are never stored in the browser's JavaScript-accessible storage.
  - A 401 from the API signs the user out of the UI.
- `DataContext` loads the company's records after sign-in:
  - settings, locations, teams, roles, people, tasks, posts and notifications
  - shifts and timesheets for about 12 weeks either side of today, with `ensureRange()` fetching more when you navigate further
- `DataContext` also exposes `create`, `update`, `remove` and `action` helpers that call the API and merge the server's response into local state.
- `useApi(path, params)` handles pages that need a dedicated server query: dashboard, reports and the people directory.
- `localStorage` holds only UI preferences: schedule view, grouping, and the tasks board/list view.

## Project structure

```
src/
├── main.jsx, App.jsx        # Entry + route table (pages are lazy-loaded)
├── constants.js             # Access levels, leave types, time zones, env flags
├── services/                # api.js (Axios instance), authService.js
├── context/                 # AuthContext, DataContext, ToastContext
├── hooks/                   # useApi, useDataRequest, useLookups, useNow, usePersistentState
├── utils/                   # date, format, workforce calculations (display only)
├── components/              # ui, layout, auth, charts, schedule, people
└── pages/                   # One file per screen (auth pages in pages/auth/)
```

## Accessibility notes

- Every form field has a label. Errors are linked to their fields with `aria-describedby`.
- Visible focus rings appear on all interactive elements, and there's a "Skip to content" link.
- Dialogs trap focus, close on Escape and return focus to the button that opened them.
- Drag and drop always has a keyboard alternative.
- Charts include text values and a table view.

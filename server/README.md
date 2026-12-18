# Shiftly API (server)

Express 5 + Sequelize + PostgreSQL (Neon) REST API for Shiftly. ES modules, plain JavaScript.

The full setup, API reference and deployment guide are in the [root README](../README.md).

```bash
npm install
cp .env.example .env     # add your Neon DATABASE_URL and a JWT_SECRET
npm run db:check
npm run db:migrate
npm run db:seed          # optional demo company
npm run dev              # http://localhost:4000/api/health
```

## Folder layout

| Folder | Contents |
|---|---|
| `config/` | Environment loading/validation (`env.js`) and the Sequelize connection (`database.js`) |
| `models/` | Sequelize models; `index.js` wires up the associations |
| `migrations/` | Umzug migrations, tracked in the `sequelize_meta` table. Run with `npm run db:migrate`. |
| `seeders/` | `demoSeeder.js` creates the demo company (`npm run db:seed`) |
| `routes/` | Express routers: URL, permission check, validation schema, controller |
| `controllers/` | Request handlers. Each one scopes queries to `req.auth.companyId`. |
| `middleware/` | Auth (JWT cookie), validation (zod), rate limits + CSRF header check, error handler |
| `services/` | Tokens/hashing, email (Nodemailer), activity log, demo data |
| `utils/` | Errors, logger, time helpers, workforce calculations, serializers, query helpers |
| `scripts/` | Migration runner and DB connection check |

To add a database change, create a new file in `migrations/` named with the next timestamp. Never edit a migration that has already run in production.

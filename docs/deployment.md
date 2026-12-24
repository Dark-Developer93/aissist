# Deployment

aissist runs on Vercel. The live app uses the Neon backend: Neon Postgres for data and Better Auth for sign-in. The older Convex backend is still in the repository until the cleanup phase in [neon-migration.md](./neon-migration.md).

## Choosing the backend

`NEXT_PUBLIC_DATA_BACKEND` selects the backend at build time.

| Value | Backend |
| --- | --- |
| `neon` | Neon Postgres, Drizzle and Better Auth |
| `convex` or not set | Convex and NextAuth (legacy) |

Production must have `NEXT_PUBLIC_DATA_BACKEND=neon`. Without it, the build falls back to Convex.

Voice and photo capture works only on the Convex backend. The Capture tab is hidden on Neon.

## Deploying

- Automatic Git deployments are turned off in `vercel.json`, so merging a pull request does not deploy the app.
- Apply new database migrations before deploying code that needs them. Run `yarn db:migrate` with `DATABASE_URL_UNPOOLED` set to the target database.
- Vercel Cron calls `/api/cron/embeddings` daily and `/api/cron/ai-usage` monthly. Both need `CRON_SECRET`.

## Legacy Convex deployment

- The Convex deployment is `calculating-porpoise-264`. Preview and production share it, so function signatures must stay backward compatible and schema changes must be additive.
- Convex code is deployed separately with `npx convex deploy`. Pull requests do not deploy it.
- Keep the `CONVEX_*` and `GOOGLE_*` variables in Vercel, even though the Neon backend does not use them.
- To run the Convex backend locally, create or link a Convex project, run `npx convex dev`, and leave `NEXT_PUBLIC_DATA_BACKEND` unset.

## Environment variables

`.env.example` lists every variable with placeholder values. Never commit real secrets.

### Neon backend

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_DATA_BACKEND` | Set to `neon` |
| `NEXT_PUBLIC_APP_URL` | Public URL of the app |
| `DATABASE_URL` / `DATABASE_URL_UNPOOLED` | Pooled URL for the app, direct URL for migrations |
| `BETTER_AUTH_SECRET` / `BETTER_AUTH_URL` | Better Auth |
| `EMAIL_SERVER_*` / `EMAIL_FROM` | SMTP for verification, password reset and invite emails |
| `GEMINI_API_KEY` | Gemini API access |
| `CRON_SECRET` | Bearer token for `/api/cron/*` |
| `ADMIN_EMAILS` | Optional comma-separated list of admin emails |

### Legacy Convex backend

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_CONVEX_URL` | Convex deployment URL |
| `AUTH_SECRET` | Auth.js session secret |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth for NextAuth |
| `CONVEX_AUTH_PRIVATE_KEY` / `JWKS` | Convex JWT signing. `JWKS` is also set on Convex |
| `CONVEX_AUTH_ADAPTER_SECRET` | Protects the Auth.js adapter mutations. Set on Next.js and Convex |
| `GEMINI_API_KEY` | Also set on Convex |
| `AI_ALLOWED_ORIGINS` | Optional extra CORS origins for `/ai/*` |

## Access rules

- `/api/data/*` and `/api/ai/*` require a Better Auth session and check that the user can access the data.
- Public Convex functions require a signed-in user and only touch that user's data. Shared system projects and labels are readable by everyone signed in.
- AI use is limited per user.

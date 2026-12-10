# aissist

aissist is a personal task manager with an AI assistant. Capture tasks by hand, from natural language, or from a voice note / photo; search them semantically; plan your day; and review the week — always with confirmations before the assistant writes anything.

The backend is migrating from Convex to **Neon Postgres + Better Auth**. See [`docs/neon-migration.md`](./docs/neon-migration.md). Production still runs on Convex until Abdullah approves cutover.

## Stack

- **Next.js 14** (App Router) + TypeScript + Tailwind
- **Convex** (current production data / AI HTTP) — kept until phase 4
- **Neon Postgres + Drizzle + pgvector** (migration target)
- **Better Auth** email/password (new auth pages); legacy Google via NextAuth at `/api/convex-auth`
- **Nodemailer + React Email** — from `aissist <aissist@wemaad.net>` (Gmail send-as)
- **Google Gemini** via `@google/genai`
- **Yarn 1.22.19** and **Node 26.x** (see `package.json` `engines`)

## Local setup

1. Install Node 26 and Yarn 1.22.19.
2. Clone the repo and install dependencies:

   ```bash
   yarn install
   ```

3. Copy `.env.example` to `.env.local` and fill in placeholder values with real secrets (never commit them).
4. For the Convex path: create or link a Convex project, then `npx convex dev`.
5. For the Neon path (optional until cutover): run Postgres with pgvector, set `DATABASE_URL`, then `yarn db:migrate`. Set `NEXT_PUBLIC_DATA_BACKEND=neon` to exercise Drizzle APIs.
6. Run the Next.js app:

   ```bash
   yarn dev
   ```

Open [http://localhost:3000](http://localhost:3000).

Auth pages (Better Auth): `/auth/login`, `/auth/signup`, `/auth/verify`, `/auth/forgot-password`, `/auth/reset-password`.

## Environment variables

See `.env.example` for every variable with placeholder values only.

| Variable | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` / `DATABASE_URL_UNPOOLED` | Next.js (Neon path) | Postgres pooled / migration URLs |
| `BETTER_AUTH_SECRET` / `BETTER_AUTH_URL` | Next.js | Better Auth |
| `EMAIL_SERVER_*` / `EMAIL_FROM` | Next.js | SMTP; default from `aissist <aissist@wemaad.net>` |
| `NEXT_PUBLIC_DATA_BACKEND` | Next.js | `convex` (default) or `neon` |
| `CRON_SECRET` | Next.js | Bearer for `/api/cron/*` |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js | Convex deployment URL |
| `AUTH_SECRET` | Next.js | Auth.js session secret (Convex path) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Next.js | Google OAuth (Convex NextAuth; unused by Better Auth for now) |
| `CONVEX_AUTH_PRIVATE_KEY` / `JWKS` | Next.js (+ Convex `JWKS`) | Convex JWT signing |
| `CONVEX_AUTH_ADAPTER_SECRET` | Next.js + Convex | Protects Auth.js adapter mutations |
| `GEMINI_API_KEY` | Convex (+ Neon AI routes) | Gemini API access |
| `ADMIN_EMAILS` | Convex (optional) | Comma-separated admin allowlist for AI activity |
| `AI_ALLOWED_ORIGINS` | Convex (optional) | Extra CORS origins for `/ai/*` |

## Scripts

| Script | What it does |
| --- | --- |
| `yarn dev` | Next.js development server |
| `yarn build` | Production build |
| `yarn start` | Serve the production build |
| `yarn lint` | Typecheck (`tsc --noEmit`) and ESLint |
| `yarn test` | Vitest unit tests |
| `yarn db:generate` / `yarn db:migrate` / `yarn db:studio` | Drizzle |
| `npx convex dev` | Local Convex backend + codegen |

## Security notes

- Public Convex functions require a signed-in user and only read/write that user's data (shared system projects/labels stay readable).
- Neon `/api/data/*` and `/api/ai/*` use Better Auth sessions + ownership checks.
- Assistant and capture writes go through confirm cards / review UIs before anything is saved.
- Gemini usage is rate-limited per user (shared free-tier budget).

## Deploy

- **Vercel** hosts the Next.js app. Preview and production currently share the Convex deployment `calculating-porpoise-264`, so Convex function signature changes must stay backward compatible and schema changes must be additive.
- Deploy Convex explicitly when backend code changes (`npx convex deploy`). This repo's PRs do not auto-deploy Convex.
- Neon cutover is separate and requires Abdullah's approval (do not remove `CONVEX_*` / `GOOGLE_*` from Vercel).

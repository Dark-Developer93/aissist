# Neon migration + email/password login

Long-lived branch: `abdullah/neon-migration`. Draft PR against `main`.
Nothing is cut over to production until Abdullah approves.

## Target stack

| Layer | Choice |
| --- | --- |
| App | Next.js 14 App Router, Vercel, Tailwind, Vitest, yarn 1.22.19 |
| AI | `@google/genai` (unchanged models) |
| DB | Neon Postgres via `@neondatabase/serverless` + Drizzle ORM |
| Vectors | `pgvector` (1536-d embeddings) |
| Auth | Better Auth (**email + password only** for now) on the same DB |
| Email | Nodemailer + React Email (not Resend) |
| Client data | TanStack Query (phase 2) |
| Jobs | Vercel Cron + `CRON_SECRET` (phase 3) |

## Phases

1. **Foundation (this phase)** — Drizzle schema/migrations, DB client, Better Auth, email templates, auth pages (sign in / up / verify / forgot / reset), dark-mode-friendly auth UI.
2. **Core product** — Port tasks, projects, labels, subtodos, preferences, search; TanStack Query.
3. **AI** — Assistant, capture, smart features, AI activity, cost logging into `ai_calls` / `ai_usage_monthly`.
4. **Cleanup** — Remove Convex (`convex/`, providers, deps, env), migration script, docs polish.

## Schema summary (Postgres)

**Auth (Better Auth):** `user` (with `plan` default `free`), `session`, `account` (kept for credential accounts), `verification`, `rate_limit`.

**App:** `projects`, `labels`, `todos` (embedding `vector(1536)` + HNSW cosine), `sub_todos` (cascade delete from parent todo), `user_preferences`, `ai_calls` (optional `cost_micro_usd`, `credits`, `cached_input_tokens`), `model_prices`, `ai_usage_monthly`.

## Env vars

See `.env.example`. Critical for phase 1:

- `DATABASE_URL` / `DATABASE_URL_UNPOOLED`
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
- `EMAIL_SERVER_HOST`, `EMAIL_SERVER_PORT`, `EMAIL_SERVER_USER`, `EMAIL_SERVER_PASSWORD`, `EMAIL_FROM`
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — **currently unused by Better Auth**; kept for later and still used by legacy Convex NextAuth

## Neon setup (Abdullah)

1. Create a Neon project; pick a region close to the Vercel deployment (`iad1` or `fra1`).
2. Enable the `vector` extension (`CREATE EXTENSION vector;`).
3. Use branches for preview vs production.
4. Copy pooled URL → `DATABASE_URL`, direct URL → `DATABASE_URL_UNPOOLED`.
5. Run `yarn db:migrate` against the unpooled URL.

## Google login status

**Better Auth Google OAuth is disabled** — the new auth pages are email + password only (verify, reset, rate limits).

Production still signs in with **Google via Convex NextAuth** at `/api/convex-auth/*` until cutover. No new Google redirect URI is required for Better Auth right now. `GOOGLE_CLIENT_*` env vars stay in place for that legacy path and for a possible later re-enable.

## Local DB for agents / CI

Docker is preferred (`pgvector/pgvector:pg16`). This environment uses apt Postgres 16 + `postgresql-16-pgvector`:

```bash
export DATABASE_URL=postgresql://aissist:aissist@127.0.0.1:5432/aissist
yarn db:generate
yarn db:migrate
```

## Cutover / rollback (outline)

**Cutover (later):** export Convex → run `scripts/migrate-convex-to-neon.ts` → flip Vercel env to Neon + Better Auth → smoke email/password auth + tasks + AI.

**Rollback:** keep Convex deployment and NextAuth env until cutover is verified; revert the Vercel env pointer to Convex URLs / secrets. Schema on Neon is additive and unused until traffic flips.

### Phase 4 standing rule (env vars)

When removing Convex **code** / the `convex` package: **do not remove Convex env vars.** Keep `CONVEX_DEPLOYMENT`, `NEXT_PUBLIC_CONVEX_URL`, `CONVEX_DEPLOY_KEY`, and any other `CONVEX_*` keys in `.env.example` (mark them unused, kept for possible later use). Keep env validation tolerant of them being set. **Never touch them in Vercel.** Same policy as `GOOGLE_*`.

## Commands

```bash
yarn db:generate   # drizzle-kit generate
yarn db:migrate    # drizzle-kit migrate
yarn db:studio     # drizzle-kit studio
```

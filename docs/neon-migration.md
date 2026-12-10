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
| Client data | TanStack Query (`NEXT_PUBLIC_DATA_BACKEND=neon`) |
| Jobs | Vercel Cron + `CRON_SECRET` (daily on Hobby; embeddings `0 4 * * *`, usage rollup monthly) |

## Phases

1. **Foundation** — Drizzle schema/migrations, DB client, Better Auth, email templates, auth pages.
2. **Core product + AI** — Drizzle data layer, `/api/data/*` + `/api/ai/*`, TanStack Query, pgvector search, Vercel Cron. Convex remains the default until cutover.
3. **Import + cutover (this phase)** — `scripts/migrate-convex-to-neon.ts`, seed system rows, flip `NEXT_PUBLIC_DATA_BACKEND=neon` + Neon env on Vercel (**Abdullah-approved only**).
4. **Cleanup** — Remove Convex code/package (keep `CONVEX_*` and `GOOGLE_*` env keys unused).

## Dual-path switch

| `NEXT_PUBLIC_DATA_BACKEND` | Behavior |
| --- | --- |
| unset / `convex` (default) | Existing Convex queries/mutations/actions; NextAuth + ConvexProvider mounted |
| `neon` | TanStack Query → `/api/data/*` and `/api/ai/*` (Drizzle); **skips** ConvexProvider and NextAuth `SessionProvider` |

## Schema summary (Postgres)

**Auth (Better Auth):** `user` (with `plan` default `free`, plus admin-ready `role` / `banned` / `banReason` / `banExpires`), `session` (optional `impersonatedBy`), `account`, `verification`, `rate_limit`.

**App:** `projects`, `labels`, `todos` (embedding `vector(1536)` + HNSW cosine), `sub_todos`, `user_preferences`, `ai_calls`, `model_prices`, `ai_usage_monthly`.

## Env vars

See `.env.example`. Critical for Neon path:

- `DATABASE_URL` / `DATABASE_URL_UNPOOLED` — **required at request time**; build may use a placeholder, runtime must fail loudly without a real URL
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
- `EMAIL_SERVER_*`, `EMAIL_FROM` (default documented: `aissist <aissist@wemaad.net>`)
- `CRON_SECRET` — Bearer token for `/api/cron/*`
- `NEXT_PUBLIC_DATA_BACKEND=neon` — opt into the Drizzle client path
- `GOOGLE_CLIENT_*` — unused by Better Auth; kept for Convex NextAuth
- `CONVEX_*` — keep set; unused after phase 4 code removal. **Not required for `next build` when `NEXT_PUBLIC_DATA_BACKEND=neon`.**

## Neon setup (Abdullah)

1. Create a Neon project; pick a region close to the Vercel deployment.
2. Enable the `vector` extension.
3. Copy pooled URL → `DATABASE_URL`, direct URL → `DATABASE_URL_UNPOOLED`.
4. Run `yarn db:migrate` against the unpooled URL.
5. Set `CRON_SECRET` and `NEXT_PUBLIC_DATA_BACKEND=neon` only when ready to cut over.

## Local DB for agents / CI

```bash
export DATABASE_URL=postgresql://aissist:aissist@127.0.0.1:5432/aissist
yarn db:generate
yarn db:migrate
```

## Phase 3 import script

```bash
# Dry-run (default): maps Convex users → Better Auth by email; prints plan; no writes.
yarn tsx scripts/migrate-convex-to-neon.ts --input ./path/to/convex-export

# Execute only after reviewing dry-run skips (never against prod without approval).
yarn tsx scripts/migrate-convex-to-neon.ts --input ./path/to/convex-export --execute
```

Export folder expects JSON arrays: `users.json`, `projects.json`, `labels.json`, `todos.json`, `subTodos.json`, `userPreferences.json`, optional `aiCalls.json`.

Idempotency: user projects/labels matched by `(userId, name)`; todos by `(userId, taskName, projectId)`; sub-todos by `(userId, parentId, taskName)`; preferences skipped if a row already exists; AI calls keyed `import_<convexId>`.

## Cutover checklist (Abdullah-approved)

Do **not** run the import against production until this list is checked.

### Before

- [ ] Neon project ready; `vector` enabled; migrations applied on a **non-prod** branch first.
- [ ] Better Auth users exist for every Convex user that should migrate (same emails).
- [ ] Dry-run import on a Neon **test branch**; review `usersSkipped` and counts.
- [ ] Smoke on preview with `NEXT_PUBLIC_DATA_BACKEND=neon`: sign-up → verify → onboarding (`/loggedin/start`) → projects/tasks/sub-tasks/filters/labels → cascade delete → AI (plan day / quick add / suggest) → admin activity (if admin email).
- [ ] Confirm Convex production remains the live default (`NEXT_PUBLIC_DATA_BACKEND` unset).

### Cutover window

- [ ] Announce maintenance / read-only if needed.
- [ ] Fresh Convex export → dry-run → `--execute` against the target Neon DB.
- [ ] Set Vercel env (preview first, then production): `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_*`, email vars, `CRON_SECRET`, `NEXT_PUBLIC_DATA_BACKEND=neon`.
- [ ] Redeploy. Keep `CONVEX_*` / `GOOGLE_*` in Vercel untouched.
- [ ] Smoke production: auth, inbox/today, create/edit/delete task, label filters, one AI call, cron auth with `CRON_SECRET`.

### Rollback

- [ ] Unset `NEXT_PUBLIC_DATA_BACKEND` (or set `convex`) on Vercel and redeploy.
- [ ] Leave Neon data in place; do not delete Convex deployment or `CONVEX_*` / `GOOGLE_*` env vars.

### Phase 4 standing rule (env vars)

When removing Convex **code** / the `convex` package: **do not remove Convex env vars.** Keep `CONVEX_*` and `GOOGLE_*` in `.env.example` (marked unused). **Never touch them in Vercel.**

## Commands

```bash
yarn db:generate   # drizzle-kit generate
yarn db:migrate    # drizzle-kit migrate
yarn db:studio     # drizzle-kit studio
yarn tsx scripts/migrate-convex-to-neon.ts --input ./export   # dry-run
```

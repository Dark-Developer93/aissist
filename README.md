# aissist

aissist is a personal task manager with an AI assistant. Capture tasks by hand, from natural language, or from a voice note / photo; search them semantically; plan your day; and review the week — always with confirmations before the assistant writes anything.

## Stack

- **Next.js 14** (App Router) + TypeScript + Tailwind
- **Convex** for the database, queries/mutations/actions, and HTTP AI endpoints
- **NextAuth (Auth.js)** with Google sign-in, backed by a Convex adapter
- **Google Gemini** for chat, capture, embeddings, and smart features
- **Yarn 1.22.19** and **Node 26.x** (see `package.json` `engines`)

## Local setup

1. Install Node 26 and Yarn 1.22.19.
2. Clone the repo and install dependencies:

   ```bash
   yarn install
   ```

3. Copy `.env.example` to `.env.local` and fill in placeholder values with real secrets (never commit them).
4. Create or link a Convex project, then push the schema and functions:

   ```bash
   npx convex dev
   ```

5. Set Convex env vars (at least `GEMINI_API_KEY`, plus Auth/JWKS values as in `.env.example`).
6. Run the Next.js app:

   ```bash
   yarn dev
   ```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

See `.env.example` for every variable with placeholder values only.

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js | Convex deployment URL |
| `AUTH_SECRET` | Next.js | Auth.js session secret |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Next.js | Google OAuth |
| `CONVEX_AUTH_PRIVATE_KEY` / `JWKS` | Next.js (+ Convex `JWKS`) | Convex JWT signing |
| `CONVEX_AUTH_ADAPTER_SECRET` | Next.js + Convex | Protects Auth.js adapter mutations |
| `GEMINI_API_KEY` | Convex | Gemini API access |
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
| `npx convex dev` | Local Convex backend + codegen |

## Security notes

- Public Convex functions require a signed-in user and only read/write that user's data (shared system projects/labels stay readable).
- Assistant and capture writes go through confirm cards / review UIs before anything is saved.
- Gemini usage is rate-limited per user (shared free-tier budget across chat, capture, search, suggest, and smart features).

## Deploy

- **Vercel** hosts the Next.js app. Preview and production currently share the Convex deployment `calculating-porpoise-264`, so Convex function signature changes must stay backward compatible (new args optional) and schema changes must be additive.
- Deploy Convex explicitly when backend code changes (`npx convex deploy`). This repo's PRs do not auto-deploy Convex.

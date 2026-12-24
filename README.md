# aissist

An AI task manager. Add tasks in plain language, search them by meaning, plan your day, and ask an assistant to reorganize your list. The assistant proposes each change, and nothing is saved until you confirm it.

**[Live demo](https://aissist.wemaad.net)** (free sign-up with email)

![The Today view in aissist, with overdue and due tasks, the Plan my day button and the Ask AI assistant](./docs/images/today.png)

## Features

- **Assistant:** ask for changes in chat, such as "Move everything due Friday to Monday". Each change appears as a card to confirm or dismiss.
- **Ask:** get answers about your own tasks, with links to the tasks used as sources.
- **Semantic search:** find tasks by meaning, not only by exact words.
- **Planning:** Plan my day orders today's tasks, and the weekly review looks back at the week.
- **Quick add and suggestions:** turn a sentence into a task, spot duplicates, and get suggestions for missing tasks.
- **Teams:** shared workspaces with invites and roles.

## How the AI works

- **Tool calling:** the assistant reads tasks through typed tools and streams its answer. Its write tools only create proposals. A separate endpoint applies a change after the user confirms it.
- **Retrieval (RAG):** tasks are embedded with `gemini-embedding-001` and searched by cosine similarity in Postgres with pgvector. Ask answers only from the retrieved tasks and cites them.
- **Prompt injection:** the prompts tell the model to treat task text as data and to ignore instructions inside it. The confirmation step is the second line of defense.
- **Reliability:** Gemini calls use timeouts, retries with backoff, and a lighter fallback model.
- **Cost control:** calls are logged with tokens and cost, and each plan has a monthly credit limit.

The main code is in [`lib/ai`](./lib/ai), [`app/api/ai`](./app/api/ai) and [`convex/lib/assistant`](./convex/lib/assistant).

## Stack

- **App:** Next.js 14 (App Router), TypeScript, Tailwind CSS, TanStack Query
- **Data:** Neon Postgres, Drizzle ORM, pgvector
- **AI:** Google Gemini through `@google/genai`
- **Auth and email:** Better Auth (email and password), Nodemailer, React Email
- **Quality:** Vitest, ESLint, and GitHub Actions for type checks, lint, tests and build
- **Hosting:** Vercel

## Run it locally

You need Node 26, Yarn 1.22.19, a Postgres database with the pgvector extension, a Gemini API key, and an SMTP account for the verification email.

1. Install the dependencies:

   ```bash
   yarn install
   ```

2. Copy the example environment file and fill in your own values:

   ```bash
   cp .env.example .env.local
   ```

   Set `NEXT_PUBLIC_DATA_BACKEND=neon`. The variables are described in [docs/deployment.md](./docs/deployment.md#environment-variables).

3. Create the tables. This command needs `DATABASE_URL_UNPOOLED` or `DATABASE_URL` in your shell:

   ```bash
   yarn db:migrate
   ```

4. Start the app and open [http://localhost:3000](http://localhost:3000):

   ```bash
   yarn dev
   ```

## Scripts

| Script | What it does |
| --- | --- |
| `yarn dev` | Start the development server |
| `yarn build` / `yarn start` | Build and serve the production app |
| `yarn lint` | Type check and ESLint |
| `yarn test` | Unit tests |
| `yarn db:generate` / `yarn db:migrate` / `yarn db:studio` | Drizzle migrations and studio |

## More documentation

- [Deployment and environment variables](./docs/deployment.md)
- [Migration from Convex to Neon](./docs/neon-migration.md)

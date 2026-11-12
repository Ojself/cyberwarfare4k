# CyberhackerWarfare4000

A season-long multiplayer hacker war in the browser. Pull crimes, hack and defraud other players, and climb the ladder; die and you start over from nothing.

Next.js 16 (App Router, Cache Components), Better Auth, Drizzle ORM on Postgres, live events over SSE.

## Local setup

```sh
docker compose up -d                            # Postgres on :54329 (web/docker-compose.yml)
cp .env.example .env                            # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm install
pnpm db:migrate && pnpm db:seed
pnpm dev                                        # http://localhost:3000
```

Without `RESEND_API_KEY`, verification links are printed to the dev server log instead of emailed.

To start playing: sign up, open the verification link, then promote yourself and start a season.

```sh
pnpm make-admin you@example.com   # then reload; /admin is now available
```

Open `/admin` and start a season; players can create hackers once one is active.

### Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `TEST_DATABASE_URL` | Database used by `pnpm test` (created automatically) |
| `BETTER_AUTH_SECRET` | Session signing secret |
| `BETTER_AUTH_URL` | Public base URL of the app |
| `RESEND_API_KEY`, `EMAIL_FROM` | Verification emails (required in production) |

## Tests

- `pnpm test` runs Vitest against the real Postgres in Docker (`chw4k_test`).
- `pnpm e2e` runs the Playwright two-player fight in Chrome. It uses the installed Google Chrome (Playwright channel `chrome`), so install Chrome first; `pnpm exec playwright install` is not enough. It recreates a dedicated `chw4k_e2e` database, migrates and seeds it, and starts `next dev` on port 3200. It never touches `chw4k`.

## Deploy to Vercel

1. Import the repo and set **Root Directory** to `web`.
2. Add Neon through the Vercel Marketplace integration; it provides `DATABASE_URL`. Use the pooled connection string for the app. Migrations run with postgres-js, so the pooled URL works for them too.
3. Set `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), `BETTER_AUTH_URL` (the production URL), `RESEND_API_KEY` and `EMAIL_FROM`.
4. The `vercel-build` script is used automatically: `pnpm db:migrate && pnpm db:seed && next build`. Migrations and the idempotent city/crime seed run on every deploy.

`pnpm db:migrate` uses `scripts/migrate.ts` (drizzle-orm migrator, non-zero exit on failure) rather than `drizzle-kit migrate`.

### Deploy checklist

- Confirm Vercel sets `x-forwarded-for` to the real client IP; signup fingerprints and rate limits trust its first entry.
- Use strong, unique secrets; never reuse the local or e2e ones.
- Create the first admin against the production database: `DATABASE_URL=<prod url> pnpm make-admin you@example.com`.
- Open `/admin` and start a season.

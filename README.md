# TokenPilot

LLM API cost optimizer. Enter your workloads (manually or in plain English) and see a deterministic
estimate of baseline spend, optimized spend, and where the savings come from — then share a
privacy-safe report.

> **Status:** under active development. This README will be finalized with real deployment and test
> evidence. Planning lives in [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md); every requirement is
> tracked in [REQUIREMENTS_CHECKLIST.md](./REQUIREMENTS_CHECKLIST.md).

## Stack

React + Vite + Tailwind CSS + Recharts (JavaScript only) · Node.js + Express · MySQL 8 + Prisma ·
Zod · Vitest + React Testing Library + Supertest · Resend · GitHub Actions.

## Planned layout

```
client/   React SPA (Vite)
server/   Express API + Prisma schema/migrations
shared/   Zod contracts and enums shared by both
```

## Getting started (local)

1. `npm install`
2. Copy `server/.env.example` to `server/.env` and fill `DATABASE_URL` / `TEST_DATABASE_URL`
   (dedicated MySQL user; `tokenpilot` and `tokenpilot_test` schemas). Add `LLM_API_KEY` for the
   plain-English intake.
3. Copy `client/.env.example` to `client/.env`.
4. `npm run db:generate && npm run db:migrate && npm run db:seed`
5. `npm run dev` (API on :3001, web on :5173)

Secrets live only in git-ignored `.env` files — never in the repo or the browser.

## Honest notes

- The 20% "Meterline committed-capacity" discount is an **assignment assumption**, not a real
  provider-wide discount. It is labeled as such throughout the UI and docs.
- TokenPilot analyzes and recommends. It does not reroute, migrate or modify any production API
  calls, and it never asks for provider credentials.

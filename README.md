# EDMO 360 Campaign Planner

An agentic admissions campaign planner slice built for the fictional **Connected University** (`example.edu`). A **Marketing** user turns an event brief into recommended channel allocations, generated ad copy / landing page / registration form drafts, compliance-checked approvals, a simulated launch, and a full audit log. **Admissions Advisors** are blocked in both the UI and the API.

---

## Quick Setup (≤ 5 Commands)

```bash
git clone <your-repo-url>
cd edmo-360-campaign-planner
npm install
cp .env.example .env
npm run dev
```

Open **http://localhost:3000** and choose a demo account:
- **Marketing (Full access):** `maya.chen@example.edu`
- **Admissions Advisor (Blocked — UI & API `403`):** `alex.rivera@example.edu`

> Works completely **offline** out of the box using the local SQLite file store (`./data/edmo.db` via `@libsql/client`) and the deterministic `TemplateGenerator`. Database tables and demo accounts are created automatically on first request.

### Useful Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start local development server |
| `npm test` | Run all 16 Vitest unit & integration tests |
| `npm run lint` | Run TypeScript strict typecheck (`tsc --noEmit`) |
| `npm run build` | Create production Next.js build |
| `npm run db:seed` | Optional: seed a sample Connected University brief |

### Optional: Enable Gemini LLM Provider

Set these environment variables in `.env` (never commit `.env` or API keys):

```bash
GENERATOR_PROVIDER=gemini
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.0-flash
```

All Gemini output still passes through the exact same server-side compliance checks before approval, and gracefully falls back to `TemplateGenerator` on network or format errors.

---

## Architecture Sketch

```mermaid
flowchart LR
    U["Browser UI<br/>Next.js App Router + Tailwind"] -->|"Signed HTTP-only Cookie"| API["API Route Handlers<br/>/api/auth · /api/campaigns · /api/assets · /api/audit"]
    API --> AUTH["RBAC Guard<br/>requireMarketingUser()"]
    AUTH --> SVC["Domain Service<br/>State Machine · Estimator · Compliance Engine"]
    SVC --> GEN["TextGenerator Interface"]
    GEN --> TPL["TemplateGenerator<br/>(Default · Offline)"]
    GEN --> LLM["GeminiGenerator<br/>(Optional · GEMINI_API_KEY)"]
    SVC --> DB["Drizzle ORM + @libsql/client<br/>Local SQLite file / Turso on Vercel"]
    SVC --> AUD["Append-Only Audit Log"]
```

---

## Data Model

Defined in [`src/db/schema.ts`](./src/db/schema.ts):

- **`users`** — `id`, `email` (`example.edu`), `name`, `role` (`marketing` | `admissions_advisor`)
- **`campaigns`** — `id`, `title`, `eventType`, `program`, `eventDateTime`, `audience`, `registrationGoal`, `paidBudget`, `status` (`brief_draft` → `plan_ready` → `plan_approved` → `drafts_ready` → `launched`), timestamps
- **`campaign_options`** — `id`, `campaignId`, `channel`, `label`, `audience`, `rationale`, `isPaid`, `cpr`, `allocatedBudget`, `estimatedRegistrations`, `selected`, `approved`, `sortOrder`
- **`assets`** — `id`, `campaignId`, `optionId`, `type` (`ad_copy` | `landing_page` | `registration_form`), `channel`, `title`, `contentJson`, `status` (`draft` | `approved`), `checksJson`, `version`, `generatorSource`, `updatedBy`, `updatedAt`
- **`audit_logs`** — append-only log with `actorEmail`, `actorRole`, `action`, `entityType`, `entityId`, `detailsJson`, `createdAt`
- **`launch_records`** — immutable launch snapshot with budgets, projected registrations, and live asset/channel list

---

## Key Decisions

1. **libSQL + Drizzle over `better-sqlite3`:** Works zero-config offline with `file:./data/edmo.db` and switches seamlessly via `DATABASE_URL` + `DATABASE_AUTH_TOKEN` to hosted Turso on Vercel without native addon issues or ephemeral filesystem data loss.
2. **Signed HTTP-only cookies over spoofable headers:** Demo sign-in issues an HMAC-SHA256 signed session cookie verified server-side with `timingSafeEqual`. A forged `x-user-role: marketing` header is rejected with `401`.
3. **Paid vs. Owned channel math:** Paid channels (Google Search, Meta, LinkedIn, Retargeting) count toward the paid budget cap and use `floor(budget / cpr)`. Owned channels (Email, Organic) use an operational baseline allowance for estimates so there is never division-by-zero or distorted ad spend totals.
4. **Server-enforced compliance & state machine:**
   - Unicode-safe trimmed character counting (`[...str.trim()].length`) for Google Search (headline ≤ 30, description ≤ 90) and every other channel.
   - Targeted regex rules for admission and outcome promises (avoids false positives on phrases like *"guaranteed live Q&A time"*).
   - Structural check ensuring registration forms contain an explicit `email_consent` field of type `consent` (not merely a word match).
   - Editing or regenerating any asset resets its status back to `draft` and re-runs checks.
   - Launch atomically re-verifies plan approval, all asset approvals, and all compliance checks on the server.
5. **Single `TextGenerator` interface:** Keeps `TemplateGenerator` (offline default) and `GeminiGenerator` (optional env key) completely swappable without touching business logic or API routes.

---

## Tests

16 Vitest tests across:
- [`tests/compliance.test.ts`](./tests/compliance.test.ts) — Google 30/90 limits, exact boundary lengths, admission/outcome promises, benign copy non-false-positive, missing/valid `email_consent`, safe CPR math, offline `TemplateGenerator`.
- [`tests/workflow-rbac.test.ts`](./tests/workflow-rbac.test.ts) — `401` on unauthenticated & spoofed `x-user-role` headers, `403` for Admissions Advisor, `marketing` cookie pass, `409` draft-before-plan-approval block, `422` compliance-violation approval block, edit-resets-approval & launch gate, end-to-end audit log recording.

---

## Deploying to Vercel

1. Create a free [Turso](https://turso.tech) libSQL database and copy its URL and auth token.
2. Push this repository to GitHub and import it into Vercel.
3. Set environment variables in Vercel:
   - `DATABASE_URL` (Turso libSQL URL)
   - `DATABASE_AUTH_TOKEN` (Turso auth token)
   - `SESSION_SECRET` (random 32+ byte secret)
   - `GENERATOR_PROVIDER` (`template` or `gemini`)
   - `GEMINI_API_KEY` (only if using `gemini`)
4. Deploy — tables and fictional Connected University demo users initialize automatically on first request.

---

## What I Would Build Next

- **Plain-language Chat Panel (Stretch):** Natural-language brief parsing and orchestration calling the exact same backend APIs with explicit **Confirm** buttons before every approval or launch.
- **Multi-institution tenancy & real SSO:** Replace demo role sign-in with university SSO/OIDC and per-tenant isolation.
- **Real ad platform adapters:** Connect approved campaigns to Meta, Google Ads, LinkedIn, and CRM webhooks with dry-run previews and rollback support.
- **Richer landing page / form builder:** Drag-and-drop fields, UTM tracking templates, and A/B copy variations with historical CPR calibration.

---

## How AI Coding Tools Were Used

An AI coding assistant (Antigravity / Gemini) was used to analyze the assignment specification, audit the initial execution plan for edge cases (Vercel persistence, header spoofing, stale approvals, owned-channel CPR math, compliance false positives), scaffold the Next.js + Drizzle + Vitest codebase, and write documentation. Every module, API gate, compliance rule, and test was structured for clarity and verified with automated tests and typechecking.

*All institutional names, emails (`example.edu`), budgets, and launch records in this project are fictional.*

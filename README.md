<div align="center">

# Formly

**Multi-user form builder with public responses & realtime analytics**

[![React](https://img.shields.io/badge/React-18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Recharts](https://img.shields.io/badge/Recharts-2-8884d8?style=for-the-badge&logo=recharts&logoColor=white)](https://recharts.org/)
[![Express](https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-PostgreSQL-C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![CI](https://github.com/hafidzbey/Formly/actions/workflows/ci.yml/badge.svg)](https://github.com/hafidzbey/Formly/actions)

</div>

---

## Overview

**Formly** is a free, multi-user form builder. Create a form in minutes, share a short public link, and collect responses from **anyone** — no account required to fill one out. Responses roll into realtime analytics: option breakdowns (bar + pie charts) and rating averages.

It's a real, production-ready SaaS starter with a distinct two-sided pattern: authenticated **builders** who own forms, and anonymous **respondents** who submit via a public slug. JWT auth, multi-tenant data isolation, six question types, and server-side response aggregation.

- **Multi-user builder + public respondent** — owners manage forms behind login; respondents submit via `/f/:slug` with no auth.
- **Six question types** — short text, paragraph, multiple choice, dropdown, checkboxes, rating (1–5).
- **Realtime analytics** — bar + pie per option, rating averages, total response count, refreshable.
- **Form control** — open/close a form to accept or stop responses, copy the share link, preview.
- **Raw responses** — fetch per-response answers for export or inspection.

---

## Interface & Workflow Showcase

<p align="center">
  <img src="docs/screenshot-landing.png" alt="Formly Landing" width="100%" />
</p>

| Builder Dashboard | Results (Realtime Charts) |
| :---: | :---: |
| <img src="docs/screenshot-dashboard.png" alt="Formly Dashboard" width="100%" /> | <img src="docs/screenshot-results.png" alt="Formly Results" width="100%" /> |

---

## Features

| Area | Detail |
| :--- | :--- |
| **Authentication** | Email/password registration, `bcrypt` hashing (cost 12), JWT sessions (30d), `requireAuth` middleware |
| **Forms** | Create / edit title / delete (owner only); short public `slug` (nanoid) per form; open/close to accept responses |
| **Questions** | Six types: `text`, `paragraph`, `choice`, `dropdown`, `checkbox`, `rating`; optional help text, required flag, options array |
| **Public form** | `GET /api/public/:slug` serves form + questions; `POST /api/public/:slug/submit` records a response (no auth) |
| **Responses** | One `responses` row per submission, `answers` rows per question; checkbox values stored as JSON arrays |
| **Analytics** | Aggregates option counts (choice/dropdown/checkbox), rating averages, and total responses server-side |
| **Validation** | Zod schemas on every write; question IDs validated against the form on submit |
| **Security** | Passwords never returned; ownership checks; unique slug/email; cascade deletes; parameterized queries via Drizzle |

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 5, React Router 6 | SPA with builder (auth) + public respondent routes |
| **Charts** | Recharts 2 | Bar + pie per option, rating visual |
| **Styling** | Tailwind CSS 3, Plus Jakarta Sans + Inter | Utility-first UI |
| **Backend** | Express 4, Node 22 (`tsx` dev / bundled `esm` prod) | REST API, static serving, SPA fallback |
| **ORM & DB** | Drizzle ORM, Drizzle Kit, `pg`, PostgreSQL | Type-safe schema, migrations, pooling |
| **Auth** | `bcryptjs`, `jsonwebtoken`, Zod | Hashing, sessions, validation |
| **IDs** | `nanoid` | Public form slugs |

---

## Project Structure

```text
formly/
├── client/
│   ├── index.html                      # HTML shell & fonts
│   └── src/
│       ├── lib/api.ts                  # Typed fetch client + types + constants
│       ├── pages/
│       │   ├── Landing.tsx             # Marketing hero + features
│       │   ├── Login.tsx               # Sign-in
│       │   ├── Register.tsx            # Sign-up
│       │   ├── Dashboard.tsx           # Form list, create, copy link, delete
│       │   ├── FormEditor.tsx          # Add/remove questions, open/close
│       │   ├── FormResults.tsx         # Realtime charts + rating averages
│       │   └── PublicForm.tsx          # /f/:slug respondent view + submit
│       ├── App.tsx                     # Routes + PrivateRoute guard
│       ├── main.tsx                    # React entry
│       └── index.css                   # Tailwind + avatar/type styles
├── server/
│   ├── index.ts                        # Express app, routes, static, SPA fallback
│   ├── auth.ts                         # bcrypt + JWT + requireAuth
│   ├── seed.ts                         # demo user + "Product Feedback" form
│   ├── routes/
│   │   ├── auth.ts                     # register / login / me
│   │   ├── forms.ts                    # CRUD + questions + responses + analytics
│   │   └── public.ts                   # get form + submit response (no auth)
│   └── db/
│       ├── schema.ts                   # users/forms/questions/responses/answers
│       └── index.ts                    # pg Pool + Drizzle client
├── drizzle/                            # Generated SQL migrations
├── .env.example                        # Environment template (no secrets)
├── drizzle.config.ts                   # Drizzle Kit config
├── package.json                        # Scripts & dependencies
├── tailwind.config.js                  # Tailwind theme + brand palette
├── tsconfig.json                       # Strict TypeScript config
└── vite.config.ts                      # Vite + React + API proxy
```

---

## Application Architecture

```text
┌────────────────────────────────────────────────────────────────┐
│                Browser Client (React 18 + Vite + Recharts)      │
│                                                                │
│  Builder (auth): Dashboard / FormEditor / FormResults           │
│  Respondent (public): /f/:slug PublicForm                       │
│         │                          │                           │
└─────────┼──────────────────────────┼───────────────────────────┘
          │  /api/forms/* (Bearer)    │  /api/public/* (no auth)
┌─────────▼──────────────────────────▼───────────────────────────┐
│                    Express API Server (:3000)                    │
│                                                                │
│  /api/auth/*    /api/forms/*        /api/public/*               │
│  • register     • CRUD + questions  • GET :slug (form+questions)│
│  • login        • GET :id/responses • POST :slug/submit (record)│
│  • me           • GET :id/analytics (aggregate)                  │
│  • bcrypt+JWT   • PATCH open/close                               │
└──────────────────────────────┬───────────────────────────────────┘
                               │ Drizzle ORM / parameterized SQL
┌──────────────────────────────▼───────────────────────────────────┐
│                           PostgreSQL                              │
│  users • forms (slug, accept_responses) • questions               │
│  responses (per submission) • answers (per question value)        │
└──────────────────────────────────────────────────────────────────┘
```

### Response & Analytics Flow
1. **Submit** — a respondent posts answers to `/api/public/:slug/submit`; the server validates question IDs belong to the form, creates one `responses` row, and inserts one `answers` row per answered question (checkbox arrays stored as JSON).
2. **Aggregate** — `/api/forms/:id/analytics` groups option counts for choice/dropdown/checkbox, averages ratings, and counts total responses — all server-side.
3. **Visualize** — the results page renders each question as a bar + pie chart (options) or a star rating with average, refreshable on demand.

---

## How to Build & Run

### 1. Prerequisites
- **Node.js** `>= 20`
- **PostgreSQL** — local, or free hosted (Neon / Supabase / Railway)

### 2. Install dependencies
```bash
npm install --legacy-peer-deps
```

### 3. Configure environment
Copy `.env.example` to `.env` and fill in your database connection:
```env
PORT=3000
DATABASE_URL="postgresql://user:password@host:5432/formly"
DB_SSL="true"
JWT_SECRET="a-long-random-secret"
CLIENT_URL="http://localhost:5173"
```

### 4. Apply the database schema
```bash
npm run db:push
```

### 5. (Optional) Seed a demo account + form
```bash
npm run db:seed
# demo@formly.app / demo12345  ·  form "Product Feedback"
```

### 6. Development mode
Runs the API (port 3000) and Vite dev server (port 5173, proxying `/api`) together:
```bash
npm run dev
```

### 7. Type check & production build
```bash
npm run lint    # TypeScript type check
npm run build   # Builds client (Vite) + bundles server (esbuild)
npm start       # Serves API + built SPA on :3000
```

---

## API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Service health |
| `POST` | `/api/auth/register` | Public | Create account, return JWT + user |
| `POST` | `/api/auth/login` | Public | Sign in, return JWT + user |
| `GET` | `/api/auth/me` | Bearer | Current user profile |
| `GET` | `/api/forms` | Bearer | List own forms (with response counts) |
| `POST` | `/api/forms` | Bearer | Create a form |
| `GET` | `/api/forms/:id` | Bearer | Form detail with questions |
| `PATCH` | `/api/forms/:id` | Bearer | Edit title / open-close responses |
| `DELETE` | `/api/forms/:id` | Bearer | Delete form (owner only) |
| `POST` | `/api/forms/:id/questions` | Bearer | Add a question |
| `DELETE` | `/api/forms/:id/questions/:qid` | Bearer | Delete a question |
| `GET` | `/api/forms/:id/responses` | Bearer | Raw responses (per-response answers) |
| `GET` | `/api/forms/:id/analytics` | Bearer | Aggregated option counts + rating averages |
| `GET` | `/api/public/:slug` | Public | Public form + questions |
| `POST` | `/api/public/:slug/submit` | Public | Submit a response (anonymous) |

---

## Deploy

### Render (recommended — subdomain `.onrender.com`)
This repo ships `render.yaml`. The production server is a single Node process serving the API + built SPA:

1. Provision a free PostgreSQL database (**Neon** or Render Postgres).
2. On Render → New → Blueprint → point at this repo (`render.yaml` is auto-detected).
3. Set `DATABASE_URL` and `CLIENT_URL`; `JWT_SECRET` is auto-generated.
4. After first deploy, run `npm run db:push` (and optionally `npm run db:seed`) against the database.

Build command: `npm install --legacy-peer-deps && npm run build` · Start command: `npm start` · Health check: `/api/health`.

### Vercel / Railway
Any Node 22 host works — build with `npm run build`, start with `npm start`, and provide the same environment variables.

---

## License

Released under the [MIT License](LICENSE).

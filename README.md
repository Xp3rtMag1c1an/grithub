# GritHub

GitHub for discipline and perseverance. Track your long-term pursuits, log daily effort, and build streaks that matter.

## Features

- **Grit Repositories** — Create repos for fitness, learning, business, or any pursuit
- **Daily Commits** — Log effort with score, duration, mood, and notes
- **Contribution Heatmap** — GitHub-style calendar showing your consistency
- **Issues** — Track obstacles like burnout, time constraints, or low energy
- **Pull Requests** — Request accountability feedback from others
- **Stars & Forks** — Discover and build on public repos
- **Streak Analytics** — Track streaks, recovery scores, and commit velocity

## Tech Stack

- **Frontend:** React, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query
- **Backend:** Express, Drizzle ORM, PostgreSQL
- **Fonts:** General Sans (Fontshare), JetBrains Mono

## Local Development

```bash
npm install
DATABASE_URL=postgresql://... npm run dev
```

## Deploy to Render

1. Push to GitHub
2. On Render, click **New > Blueprint** and connect this repo
3. The `render.yaml` will auto-create the database and web service
4. Or manually: create a PostgreSQL database, then a Web Service with:
   - Build: `npm install && npm run build && npm run db:push`
   - Start: `npm start`
   - Env: `DATABASE_URL` = your Postgres connection string

## Database

Schema is managed by Drizzle ORM. Push schema to a new database:

```bash
DATABASE_URL=postgresql://... npm run db:push
```

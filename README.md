# Room Booking

The companion code for the Udemy course **Full-Stack Spec-Driven Development in TypeScript with AI**.

A meeting-room booking app built with Next.js, TypeScript, Zod, Vitest and Playwright, developed with Claude Code one specification at a time.

## Getting started

You need Node.js 22 (22.13 or later) or 24, Git, VS Code and Claude Code. Then:

```bash
git clone https://github.com/serenity-dojo/room-booking.git
cd room-booking
git switch section-3/start      # or whichever section you're starting
npm install
npx playwright install
npm test
npm run dev
```

The app runs at http://localhost:3000.

### Switching sections

Run `npm install` every time you switch to another section's branch. Different sections use different packages, and switching branches doesn't update `node_modules`. If you see an error like `Cannot find package ...`, this is almost always why.

## Branches

Each section of the course that involves code has two branches:

- `section-N/start`: the code at the start of section N
- `section-N/solution`: the code at the end of section N

Start from a section's `start` branch and work along with the videos. If you get stuck, compare your work with its `solution` branch, or switch to the next section's `start` branch to catch up:

```bash
git switch section-12/start
```

`main` holds the starting point for the very first section.

## Useful commands

| Command | What it does |
|---|---|
| `npm test` | Runs the unit and acceptance tests (and, from Section 11, the architecture check) |
| `npm run test:e2e` | Runs the Playwright journeys |
| `npm run test:smoke` | Runs only the smoke test (set `PLAYWRIGHT_BASE_URL` to check a deployed site) |
| `npx tsc --noEmit` | Type-checks the code |
| `npm run lint` | Lints the code |
| `npm run dev` | Starts the app at http://localhost:3000 |

## Claude Code skills

The `.claude/skills/` folder holds the skills used throughout the course: `/discover`, `/accept`, `/tdd` and `/review`. They appear on the branches from the section where the course introduces them.

## Deploying your own copy

The deployment section uses your own copy of the repository. Fork this repository on GitHub, then import your fork into Vercel and add a Neon database, as shown in the course.

After each successful deployment, GitHub Actions runs a smoke test against the deployed URL. If Vercel's Deployment Protection covers that URL, create a "Protection Bypass for Automation" secret in the Vercel project's settings and add it to your GitHub repository as an Actions secret named `VERCEL_AUTOMATION_BYPASS_SECRET`.

Never commit connection strings, passwords or other secrets.

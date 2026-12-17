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
| `npm run test:smoke` | Runs only the smoke tests (set `PLAYWRIGHT_BASE_URL` to check a deployed site) |
| `npx tsc --noEmit` | Type-checks the code |
| `npm run lint` | Lints the code |
| `npm run dev` | Starts the app at http://localhost:3000 |

## Claude Code skills

The `.claude/skills/` folder holds the skills used throughout the course: `/discover`, `/accept`, `/tdd` and `/review`. They appear on the branches from the section where the course introduces them.

## Setting up Google sign-in

On the branches that include sign-in, members sign in with their Google account. For that, Google needs to know about your copy of the app, and gives you a **client ID** and a **client secret** to identify it. (This is an *OAuth client*. The Google console also offers "API keys", which are something else and won't work here.)

It is free. You can skip it if you only want to run the tests: they never contact Google. The app also starts without it, but the sign-in button shows an error.

### 1. Register the app with Google

1. Open the [Google Auth Platform](https://console.cloud.google.com/auth/overview) and sign in with any Google account.
2. Create a Google Cloud project when asked, or choose one from the project menu at the top of the page. Any name will do, such as `room-booking`.
3. Click **Get started** and fill in:
   - **App information**: a name, such as `Room Booking`, and a support email address. People signing in can see this address.
   - **Audience**: choose **External**, so that any Google account can sign in. Don't choose **Personal**: only your own account could sign in, and you can't change it later.
   - **Contact information**: an address where Google can reach you.
4. Accept Google's user data policy and create the app.

### 2. Create the client ID and secret

1. Open [Clients](https://console.cloud.google.com/auth/clients) and click **Create client**.
2. For **Application type**, choose **Web application**, and give it a name.
3. Under **Authorized redirect URIs**, add this address exactly:

   ```
   http://localhost:3000/api/auth/callback/google
   ```

   Leave **Authorized JavaScript origins** empty.
4. Click **Create**, and copy the client ID and the client secret straight away. **Google shows the secret only once.** If you lose it, add a new secret to the same client.

### 3. Choose who can sign in

A new app starts in **Testing**, where only the people you list can sign in. On the [Audience](https://console.cloud.google.com/auth/audience) page, either:

- add your own address under **Test users**, which is enough for trying it on your machine, or
- click **Publish app**, so that anyone with a Google account can sign in. Do this before you share a deployed copy. Google may first ask you to fill in these fields on the [Branding](https://console.cloud.google.com/auth/branding) page, so deploy your copy before you publish:
  - **Application home page**: `https://your-app.vercel.app`
  - **Application privacy policy link**: `https://your-app.vercel.app/privacy`. Read that page first (`app/privacy/page.tsx`), and change anything that isn't true of your copy.
  - **Authorized domains**: `your-app.vercel.app`, without `https://`. Don't upload a logo: that needs a review by Google.

The app asks Google only for a person's name, email address and profile picture, so it shouldn't need Google's review of sensitive permissions.

### 4. Add the settings on your machine

Create a file named `.env.local` in the project's main folder:

```bash
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
```

Git ignores this file. Keep it that way: never commit the secret or paste it into a chat, an issue or a screenshot.

Restart `npm run dev`, open http://localhost:3000 and click **Sign in with Google**.

### 5. Add the settings to your deployed copy

1. In Google's [Clients](https://console.cloud.google.com/auth/clients) page, open your client and add a second redirect URI, with your site's own address:

   ```
   https://your-app.vercel.app/api/auth/callback/google
   ```

2. Make a secret for the sign-in cookies. This one is yours, not Google's:

   ```bash
   openssl rand -base64 32
   ```

3. In Vercel, open your project and choose **Environment Variables** in its sidebar. If you are in the project's settings, go back to the project's main menu first. Add these for **Production**, choosing **Secret** as the type of `GOOGLE_CLIENT_SECRET` and `BETTER_AUTH_SECRET`, and **Config** for the other two:

   | Name | Value |
   |---|---|
   | `GOOGLE_CLIENT_ID` | The client ID from Google |
   | `GOOGLE_CLIENT_SECRET` | The client secret from Google |
   | `BETTER_AUTH_URL` | Your site's address, such as `https://your-app.vercel.app`, with nothing after it |
   | `BETTER_AUTH_SECRET` | The secret you just made. Anyone who has it can sign in as any member |

4. Redeploy, because Vercel applies new settings only to new deployments.

In production the app needs all four, as well as `DATABASE_URL`. If one is missing, it refuses to start, and the log names the missing setting.

Sign-in works only at the address in `BETTER_AUTH_URL`. It doesn't work on Vercel's preview deployments, because each one has a new address that Google doesn't know.

### If it doesn't work

| What you see | What to do |
|---|---|
| Google says `redirect_uri_mismatch` | The redirect URI in Google must match exactly, including `http` or `https`, the port, and no `/` at the end. A change can take from 5 minutes to a few hours to work. |
| Google says access is blocked, or the app is being tested | Add the person as a test user, or publish the app (step 3). |
| Google says `invalid_client`, or you come back with "Could not sign you in" | Check the client ID and secret for missing characters or extra spaces, then restart the app. |
| The sign-in button shows an error straight away | The app can't see the client ID and secret. Check that the file is named `.env.local`, then restart `npm run dev`. |
| It fails on your machine, and the address isn't port 3000 | Something else is using port 3000. Stop it and restart `npm run dev`. |
| "This Google account needs a name" or "has not verified this account's email address" | The app refuses these accounts. Fix the Google account, or use another one. |
| It stopped working after months without use | Google deletes clients that have been unused for six months, after emailing you. You can usually restore one from its **Deleted credentials** page for 30 days. |

## Deploying your own copy

The deployment section uses your own copy of the repository. Fork this repository on GitHub, then import your fork into Vercel and add a Neon database, as shown in the course. On the branches that include sign-in, also follow [Setting up Google sign-in](#setting-up-google-sign-in).

After each successful deployment, GitHub Actions runs the smoke tests against the deployed URL. They check that the page loads and that nobody can see or change bookings without signing in. If Vercel's Deployment Protection covers that URL, create a "Protection Bypass for Automation" secret in the Vercel project's settings and add it to your GitHub repository as an Actions secret named `VERCEL_AUTOMATION_BYPASS_SECRET`.

Never commit connection strings, passwords or other secrets.

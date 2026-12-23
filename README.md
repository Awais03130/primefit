# MyPrimeFit

AI-assisted gym and nutrition management for gyms in Pakistan. Members check in with a QR code, log meals in plain words, follow diet and workout plans that a coach approves, and ask a food assistant that only answers from their own data. Coaches see who is slipping and approve every plan and message. Owners see memberships, attendance, retention and progress.

Stack: MongoDB Atlas, Express, React (Vite), Node, Gemini API, n8n, Chatwoot and WAHA. Hosting: Hostinger (Business plan) for the website, the backend, the domain and DNS; MongoDB Atlas and Cloudinary; email through the gym's Gmail with an app password; n8n on a laptop with one command; Chatwoot and WAHA in Docker on the same computer.

```
backend/    Express REST API, Mongoose models, rule engine, seed data, tests
frontend/   React + Vite + Tailwind app for members, coaches and owners
infra/      n8n-local (one-command n8n), n8n-workflows (exports), support-local (Chatwoot and WAHA in Docker)
```

## Changes from the requirements document

These were found in review and fixed while building. Everything else follows the document.

| # | Requirement | Problem | What was built instead |
|---|---|---|---|
| 1 | MAIL-1: email through Brevo | The team chose the gym's own Gmail instead of a Brevo account and domain verification. Hostinger keeps outbound ports 465 and 587 open, so SMTP works there. | The backend sends with Nodemailer over Gmail SMTP (`GMAIL_USER`, `GMAIL_APP_PASSWORD`, an app password that needs 2-Step Verification). n8n hands its emails to the API (`POST /api/automation/send-email`), so the app password lives only in the backend. Personal Gmail allows about 500 emails a day; check Google's current limit. |
| 2 | MEM-2 midnight status update, RISK-3 daily recompute with node-cron | A backend that sleeps when idle (Render free, and Hostinger Web Apps too) never runs an in-process cron. | n8n calls `POST /api/automation/nightly` at 00:05 Asia/Karachi while it is running. It expires memberships and recomputes all risk scores. Membership status is also computed from dates on every read and check-in, so nothing is wrong between runs. |
| 3 | HUB-1 to HUB-5 marked [Must] | Chatwoot, WAHA, a paid-size VM, a domain with MX records and a spare WhatsApp number are all outside the core app and can block delivery. | Treated as [Should]. Chatwoot and WAHA run in Docker on the same computer as n8n (`infra/support-local`), so no VM, domain or MX records are needed. Workflows 07 and 09 connect WhatsApp and Chatwoot. The core app does not depend on them. |
| 4 | "MongoDB Atlas only" and "do not add services" | Chatwoot needs its own Postgres and Redis. | Postgres and Redis run in Docker for Chatwoot only. The app uses only MongoDB Atlas. |
| 5 | MAIL-1 "Remove all Gmail SMTP code" | Replaced by change 1: the team decided to send from the gym's Gmail. | Gmail SMTP with an app password is the only email path. Demo accounts (`.demo` addresses) are never emailed. |
| 6 | Demo data | Only long-standing members would never show the "not scored" state. | The seed includes three members who joined 4, 9 and 12 days ago. |
| 7 | Hosting on Vercel, Render and Cloudflare | The team already has a Hostinger Business plan with the domain on it. | The website (static build) and the backend (Node.js Web App) run on Hostinger, and DNS and SSL are managed there too. n8n runs on a laptop with one command (`infra/n8n-local`); it does not need to be reachable from the internet. |

## Run it locally

Requirements: Node.js 20 or newer, and a MongoDB connection string (a free Atlas cluster or a local `mongod`).

```bash
# 1. Backend
cd backend
cp .env.example .env          # set MONGODB_URI and JWT_SECRET at least
npm install
npm run seed                  # foods, exercises and the demo gym
npm run dev                   # http://localhost:5000/health

# 2. Frontend (new terminal)
cd frontend
cp .env.example .env          # VITE_API_URL=http://localhost:5000
npm install
npm run dev                   # http://localhost:5173
```

Without a Gemini key you can set `GEMINI_MOCK=true` in `backend/.env` for local development. It uses a small offline parser so you can click through the meal logging flow. Never set it in production.

### n8n on your laptop (one command)

From the project folder:

```bash
node infra/n8n-local/start.mjs
```

The first run installs n8n 2.50.7 (a few minutes), creates `infra/n8n-local/.env` with a new `PRIMEFIT_API_KEY` (and copies it to the clipboard on a Mac), imports workflows 01 to 06 and switches them on. Then open http://localhost:5678 and create the n8n owner account. Later runs start in a few seconds. Press Ctrl+C to stop.

Once, after the first run: paste that key as `N8N_API_KEY` in the API's settings (Hostinger > api.myprimefit.online > Environment variables) and redeploy the API. n8n needs no Gmail password: the workflows hand each email to `POST /api/automation/send-email`, and the API sends it with the Gmail login it already has.

n8n needs Node 24 or newer. With an older Node the script runs itself with Node 24 through `npx` (downloaded once). It talks to the live API by default (`PRIMEFIT_API_URL` in `.env`; use `http://localhost:5000` for a fully local setup). The live site never has to reach the laptop: workflow 06 asks the API for approved messages every minute, so check-in messages go out while the laptop is on and wait in the queue while it is off. Schedules (nightly job, weekly emails) run only while n8n is running. Workflows 07 and 09 (support hub) are added once the support hub below is set up.

### Support hub on the same computer (Chatwoot and WhatsApp)

Needs Docker Desktop. On a Mac, double-click `infra/support-local/start-mac.command` (after a fresh clone, run `chmod +x infra/support-local/start-mac.command` once, or start it with `bash infra/support-local/start-mac.command`). It:

1. makes `infra/support-local/.env` with random secrets, downloads and starts Chatwoot 4.21 (with its own Postgres and Redis) and WAHA, all bound to 127.0.0.1;
2. opens Chatwoot at http://localhost:3000 (the next free port if 3000 is taken), where you create the admin account;
3. creates an API inbox named "WhatsApp" whose replies go to n8n, and writes the Chatwoot and WAHA settings into `infra/n8n-local/.env`;
4. links the gym's WhatsApp: type the gym's number to get a code for the phone (WhatsApp > Settings > Linked devices > Link a device > Link with phone number instead), or press Return to open a page with a QR code that updates by itself.

Then restart n8n so it adds workflows 07 and 09. A member's WhatsApp message goes WAHA > workflow 07 > the Chatwoot "WhatsApp" inbox; a coach's reply goes Chatwoot > workflow 09 > WAHA > the member. Private notes are never sent. n8n reaches Chatwoot and WAHA at 127.0.0.1, not localhost, because Node may try IPv6 first and the ports listen on IPv4 only. Chatwoot normally refuses webhooks to private addresses; this local install allows them (`SAFE_FETCH_ALLOW_PRIVATE_NETWORK`) because its only webhook is n8n on the same computer.

Automatic messages: workflow 07 sends each text message to `POST /api/automation/support-answer`. Common questions (timings, fees, location, joining, check-in, password help, a greeting) are answered at once from `backend/src/config/gymInfo.js` and the active membership plans; the answer is posted in Chatwoot and workflow 09 sends it like a coach's reply. Everything else, and every photo or file, waits for a coach, and the member gets one thank-you saying a coach will reply (at most once in two hours per conversation, not while a coach is replying, and "when the gym opens" outside opening hours). Each automatic message has a private note under it in Chatwoot. `HUB_AUTO_REPLY=false` in `infra/n8n-local/.env` turns both off.

Other systems: see the commands at the top of `infra/support-local/docker-compose.yml`, then run `infra/support-local/setup.rb` inside the Chatwoot container as described in that file.

### Demo accounts

Every demo account uses the password you put in `DEMO_PASSWORD` in `backend/.env` before running `npm run seed`. Choose your own and keep it to yourself: it is not written anywhere in the code, and the login page shows no demo buttons, so only people you tell can sign in to the demo gym.

| Role | Email |
|---|---|
| Owner | owner@primefit.demo |
| Coach | coach@primefit.demo, coach.faisal@primefit.demo |
| Member | member1@primefit.demo … member30@primefit.demo |

The demo gym has 30 members with 60 days of history: steady members, members whose visits dropped (high risk), members slipping (medium risk), three new members (not scored), one expired and one frozen membership, a 17-year-old (no automatic plan), one member with an incomplete profile, pending diet and workout drafts, a rejected plan, a coach override and a stalled lift. Every demo record has `isDemo: true` and screens that show it carry a Demo data label. Running `npm run seed` again replaces demo records and never touches real ones.

### Tests

```bash
cd backend && npm test
```

Unit tests cover the Mifflin-St Jeor targets, every hard safety limit, the under-18 rule, the progressive overload rule, the risk score signals and cap, restriction filtering, the diet generator (deterministic for a seed, every day within 5 percent of calories and at least 90 percent of protein, under budget, no main dish more than twice a week, whole pieces and whole-number grams, and the lowest feasible cost when the budget is too small), portion sizes and the food number check.

### Food numbers

Every food is checked when the owner adds or edits it (`backend/src/services/foodCheck.js`): calories must match protein, carbs and fat at 4, 4 and 9 kcal per gram (within 15 percent or 20 kcal), protein, carbs and fat cannot weigh more than the serving, and no serving can hold more than 9 kcal per gram. A failed check is refused with a plain message, and the owner's form shows the same check while typing.

The 248 seed foods were checked on 17 December 2026: staples (roti, rice, milk, eggs, fruit, nuts, oils, chicken breast) were compared with USDA FoodData Central values, and every food passed the check above. Six were corrected (`backend/src/config/foodCorrections.js`); the API applies those corrections to an existing database once, at start-up. Cooked dishes are typical restaurant portions, and PKR prices are local estimates the owner can edit. `npm run check:foods` runs the check over `seed/foods.json` again.

### Portions

Diet plans use portions people eat: foods counted in pieces (roti, eggs, samosas) are whole numbers, and foods measured by bowl, cup, glass, plate or grams can be halves. Grams and calories are whole numbers. Screens show amounts in the food's own unit ("2 roti", "1½ bowls"). Existing draft and demo plans with half pieces are rebuilt once at start-up from the same targets and seed.

### Email codes

- **Sign up:** after the password, the account is saved as unconfirmed and a 6-digit code goes to the email. The account opens only after the code is entered; the welcome email goes out then.
- **Sign in on a new browser:** after the right password, a code goes to the email. Once it is entered, that browser is remembered while it is used at least once every 90 days, so it does not ask again. The browser keeps a random token; the server keeps only its SHA-256 hash, for up to 10 browsers per account.
- **Forgot password:** email, then the code, then the new password. Saving it signs that browser in and forgets every other remembered browser.
- **Codes:** 6 digits, valid for 10 minutes, 5 wrong tries, a new code at most once a minute and 5 an hour. Only an HMAC of each code is stored (`authcodes` collection), and MongoDB deletes old ones a day after they expire. Limits live in `AUTH_CODES` in `backend/src/config/rules.js`.
- **Demo accounts** (`.demo` addresses) have no inbox, so they never get codes and sign in with the password alone. A `.demo` address cannot sign up.
- Accounts made before codes existed, and accounts the owner creates, count as confirmed. They still get a code the first time they sign in on a new browser.
- Locally without Gmail, the backend prints each code in its terminal (`[dev] signup code for ...`). It never does this when `NODE_ENV=production`; there, a missing Gmail setup returns a clear error instead.
- Every code is one email from Gmail's daily sending limit.

## Design

- Palette: electric blue `#2238FF` for the brand on a near-white `#F5F6F2` page, lavender `#EAEEFF` for the guide's message bubbles, filled grey fields with no border, pill buttons, and one colour per macro (protein pink, carbs amber, fat teal). Tokens live in `frontend/src/index.css`.
- Dark mode: a moon or sun button in the app sidebar, the phone top bar and menu, the landing header and the sign-in screens. It follows the device until someone picks a mode, then remembers it in that browser (`frontend/src/lib/theme.js`; `index.html` applies it before the first paint). The dark palette redefines the same colour tokens under `.dark` in `index.css`, and charts read them as CSS variables.
- Type: Bricolage Grotesque for headings and DM Sans for text, self-hosted through `@fontsource-variable`, so no font request leaves the app.
- The guide: Gymly, a cartoon gym buddy, talks to the member in message bubbles (`HostSays` and `HostStage` in `components/Host.jsx`). His seven poses (welcome, wave, cheer, meal, dumbbell, clipboard, phone with QR code) were made with ChatGPT image generation for this project and saved as transparent WebP in `frontend/src/assets/host-*.webp`. `art.js` exports them as `HOST`.
- Flows: sign up asks one question per screen (name, email, optional phone, password, then the 6-digit code from the email) with progress dashes at the top and the main button pinned to the bottom. A new member then goes to `/app/start`, a six-step setup (goal, sex and birthday, height and weight, activity, training days, meals and budget, food limits) that saves the profile with `PUT /api/profile` and requests both plans. If the weekly budget cannot cover the calories, the diet generator's lowest feasible cost sends the member back to the budget step with a suggested amount. Success screens are full blue with the guide celebrating.
- The food assistant is a chat with Gymly: his messages are lavender bubbles with his face, the member's are blue.
- The member home shows the week's check-ins, today's workout from the approved plan, rings for calories, protein and gym days, weight trend, BMI, today's planned meals with ticks for meals already logged, next lift targets and milestones. All of it comes from the existing API; `GET /api/dashboard/member` now also returns `week`, `workoutToday`, `sessionsThisWeek`, `body` and `totalCheckins`.

### UI checks

Every screen was checked for 3 roles plus 4 member states (new, incomplete profile, expired membership, active) at 320, 360, 390, 414, 768, 1024, 1280, 1440 and 1920 px wide: 351 page loads in all, including the new setup flow. The checks were Playwright for horizontal overflow, elements outside the screen, clipped text, touch targets under 24 px and console errors, and axe-core for WCAG 2.1 AA. The final run has no failures apart from food alias lists that are cut short with an ellipsis on purpose. Drawers, every modal, toasts, the login error and keyboard focus were also opened and checked at phone and desktop sizes.

On phones, tables turn into labelled cards (`StackTable` in `components/ui.jsx`), modals open as bottom sheets, and the bottom tab bar keeps the main actions within thumb reach.

## Business rules

All numbers from section 6 live in `backend/src/config/rules.js`: activity multipliers, goal adjustments, protein per kg, fat share, hard limits, meal splits, plan tolerances, the foods the generator prefers for each meal slot, progression increments, risk points and levels, and rate limits. Change them there; nothing else hardcodes them.

- Nutrition numbers come only from the food list. Gemini returns food names, quantities and units only, and the backend validates that JSON with a schema and retries once.
- The diet plan generator is rule-based and deterministic for a given seed. It never calls an LLM.
- Risk scores and plan adjustments are rule-based and labelled that way in the interface.
- Automatic WhatsApp answers use only `backend/src/config/gymInfo.js` and the membership plans. Gemini decides whether a message is a common question and words the answer; the backend holds back any answer that mentions nutrition or has a number that is not in that info, and a coach answers instead.

## Environment variables

Backend (Hostinger Web App and local), see `backend/.env.example`:

| Variable | Notes |
|---|---|
| `PORT`, `NODE_ENV` | Locally 5000. On Hostinger, use the port the Web App settings give, if they ask for one. |
| `MONGODB_URI` | Atlas connection string with a least-privilege user. |
| `JWT_SECRET` | Long random string. Tokens last 12 hours. |
| `DEMO_PASSWORD` | Only for `npm run seed`: the password of every demo account. Not needed on Hostinger. |
| `FRONTEND_URL` | Allowed CORS origin(s), comma separated, e.g. `https://myprimefit.online`. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | From Google AI Studio. Put the model name you choose in `GEMINI_MODEL`. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Uploads go to the `PrimeFit` folder. |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `MAIL_FROM_NAME` | The gym's Gmail address, its 16-letter app password (change 1) and the sender name, `MyPrimeFit`. |
| `N8N_API_KEY` | Shared secret n8n sends as `x-api-key`. Same value as `PRIMEFIT_API_KEY` in n8n. |

Frontend (built on your computer, then uploaded): `VITE_API_URL` (for example `https://api.myprimefit.online`). It is built into the files, so set it before `npm run build`. Optionally `VITE_CHATWOOT_URL` and `VITE_CHATWOOT_WEBSITE_TOKEN` for the live chat widget.

n8n (`infra/n8n-local/.env`, made by the starter): `PRIMEFIT_API_KEY` (same value as `N8N_API_KEY`), `PRIMEFIT_API_URL`, `APP_URL`, `N8N_PORT`, and for the support hub `CHATWOOT_URL`, `CHATWOOT_API_TOKEN`, `CHATWOOT_ACCOUNT_ID`, `CHATWOOT_WHATSAPP_INBOX_ID`, `WAHA_URL`, `WAHA_API_KEY`, `WAHA_SESSION`, `HUB_WEBHOOK_TOKEN` and `HUB_AUTO_REPLY` (`true` by default). n8n reads them through `$env`, so no credentials are created inside n8n, and no email password is needed.

Support hub (`infra/support-local/.env`, random values made by the Mac starter): `CHATWOOT_SECRET_KEY_BASE`, `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `WAHA_API_KEY`, `WAHA_DASHBOARD_PASSWORD`, `HUB_WEBHOOK_TOKEN`, `WAHA_IMAGE` (Apple silicon or Intel image), and `CHATWOOT_PORT` and `WAHA_PORT` (3000 and 3001, or the next free ports).

Only `.env.example` files are committed. Never paste keys into chat or into the repository.

## Deploy

Free tier limits and prices change. Check each provider's current pricing page before you rely on a limit.

Our live addresses: `myprimefit.online` (website) and `api.myprimefit.online` (backend). Replace them with yours. hPanel menu names can differ slightly from the ones below.

### 1. Accounts (human step)

Create accounts for MongoDB Atlas, Cloudinary and Google AI Studio, and a Gmail account for the gym. You also need a Hostinger plan that supports Node.js Web Apps (Business or Cloud), and a domain connected to it. Docker Desktop is needed only for the optional support hub.

### 2. MongoDB Atlas

1. Create a free cluster.
2. Database Access: add a user with the "Read and write to any database" role only, and a long password.
3. Network Access: allow `0.0.0.0/0`, or only the outgoing IP of your Hostinger server if hPanel shows one.
4. Connect > Drivers: copy the connection string, add `/primefit` before the `?`. This is `MONGODB_URI`.
5. From your computer, with that URI and your own `DEMO_PASSWORD` in `backend/.env`, run `npm run seed` once. For a real gym with no demo data, run `npm run seed:foods` instead.

### 3. Backend on Hostinger (Node.js Web App)

1. hPanel > Websites > Create site > Web App. Import from GitHub (this repository) or upload a zip of the `backend` folder.
2. Set the app's root to `backend` if the form asks, Node.js 20 or newer, install command `npm install`, start command `npm start` (entry file `src/server.js`).
3. Environment variables: add every backend variable above. `FRONTEND_URL` is `https://myprimefit.online`.
4. Connect the subdomain `api.myprimefit.online` to this Web App and let Hostinger issue the free SSL certificate.
5. Open `https://api.myprimefit.online/health`. It should say `"database":"connected"`.

### 4. Website on Hostinger

1. On your computer: `cd frontend`, put `VITE_API_URL=https://api.myprimefit.online` in `frontend/.env`, then `npm install` and `npm run build`.
2. hPanel > Websites > `myprimefit.online` > File Manager > `public_html`: delete the placeholder files and upload everything inside `frontend/dist`, including the hidden `.htaccess`.
3. `.htaccess` (from `frontend/public/`) sends every path to `index.html`, so refreshing a page like `/app/diet` works.
4. Make sure SSL is on for `myprimefit.online` (hPanel > Security > SSL) and open the site.

### 5. DNS (hPanel > Domains > DNS / Nameservers)

The domain uses Hostinger's nameservers, so every record is added in Hostinger's DNS zone.
- `@` and `www` point to the website (Hostinger adds these when the domain is connected).
- `api` points to the backend Web App (added when you connect the subdomain).

### 6. Gmail (human step)

1. In the gym's Google Account, turn on 2-Step Verification (Security > 2-Step Verification).
2. Open https://myaccount.google.com/apppasswords, create an app password named `MyPrimeFit` and copy the 16 letters.
3. Paste it as `GMAIL_APP_PASSWORD` in the backend's Hostinger environment variables (and in your local `backend/.env`), next to `GMAIL_USER`. Never paste it into chat or the repository.
4. Changing the Google password cancels app passwords. Create a new one and paste it again if that happens.

Every email uses one layout that matches the app. Its pictures load from `https://myprimefit.online/email/`, so upload the website first.

### 7. n8n

n8n runs on a laptop with `node infra/n8n-local/start.mjs` (see "n8n on your laptop"). The live API never calls n8n; n8n calls the API, so the laptop needs no public address. Schedules run while the laptop and n8n are on, and approved messages wait in the queue while it is off.

### 8. n8n workflows

1. The starter imports and publishes the workflows by itself (01 to 06, plus 07 and 09 once the support hub is set up), again whenever a file in `infra/n8n-workflows/` changes.
2. Workflows 02 to 06 send email through the API, so they need no credential.
3. Run "MyPrimeFit: membership status and risk scores" once with Test workflow and check it returns `ok: true`.

Workflows 01 to 06 were imported into n8n 2.50 and run against the local API while building: the nightly job and the four email workflows (including the failure branch, which logs a failed email). On 17 December 2026 workflow 06 was run end to end through `infra/n8n-local/start.mjs`: a message approved in the API was picked up within a minute, sent by the API through a test mail server and marked sent. Run each email workflow once with Test workflow after you add the Gmail credential.

| File | Schedule or trigger | What it does |
|---|---|---|
| 01-nightly-jobs | 00:05 daily | Expires memberships, recomputes risk (fix 2) |
| 02-weekly-checkin | Monday 09:00 | AUTO-1 personalised check-in email |
| 03-at-risk-alert | 08:00 daily | AUTO-2 drafts outreach for high-risk members, emails each coach |
| 04-renewal-reminder | 10:00 daily | AUTO-3 email 3 days before a membership ends |
| 05-weekly-progress-report | Sunday 19:00 | AUTO-4 weekly summary email |
| 06-outreach-send | Every minute | AUTO-5 picks up coach-approved messages from `GET /api/automation/outreach-queue`, emails them and reports sent or failed |
| 07-hub-whatsapp-in | Webhook `waha-incoming` | HUB-2, HUB-3: WhatsApp message into the sender's Chatwoot conversation; common questions answered at once, a thank-you for the rest |
| 09-hub-agent-reply | Webhook `chatwoot-events` | HUB-5: coach's Chatwoot reply back on WhatsApp |

The workflows compose each email and the API sends it (`POST /api/automation/send-email`) with the gym's Gmail and records it in the email log; demo addresses are skipped and a failed send answers 502, which sends the workflow down its failure branch. Workflow 06 then reports each message with `POST /api/automation/outreach/:id/result`. Every backend automation endpoint requires the `x-api-key` header (AUTO-6). When a coach approves a message the API only queues it; each queue read claims what it returns, so two runs never send the same message, and a claim older than 10 minutes is offered again.

### 9. Support hub (optional, [Should])

The support hub runs on the same computer as n8n, see "Support hub on the same computer" above. WAHA is never exposed publicly (HUB-7): every port is bound to 127.0.0.1. Link the gym's WhatsApp with the phone-number code or the QR code; WAHA is an unofficial connection, so keep its use light. Email into Chatwoot (HUB-4) uses Chatwoot's own email inbox if needed (Chatwoot > Inboxes > Email, with the gym's Gmail and its app password); there is no separate workflow for it.

## Assumptions

- "Vegetarian" means no meat or fish; eggs and dairy are allowed. A member who avoids eggs adds "egg" to their custom restrictions.
- Plan day 1 is Monday. Plans repeat weekly.
- The diet generator does not use sweets, fast food, condiments or fried snacks. Members can still log them.
- `bcryptjs` (same algorithm as `bcrypt`, pure JavaScript) is used so installs work on every machine without build tools.
- Recharts draws the charts, `html5-qrcode` scans and `qrcode.react` draws member QR codes.
- The check-in QR token is a signed JWT with a purpose claim, valid for 7 days and refreshed whenever the member opens the Attendance page.
- A coach's target override applies until the member's next logged session, after which the rule takes over again.
- Approving a diet plan whose weekly cost is over the member's budget is refused; the coach swaps foods first.
- PDFs uploaded to Cloudinary use the `raw` resource type so they download on free accounts.
- The coach's front desk search covers all members so any coach can check anyone in; everything else a coach sees is limited to assigned members.

## Not built, or built with limits

- DIET-10 [Should], export of the approved plan as a PDF in Cloudinary: not built.
- Support hub, tested on 23 December 2026 with Chatwoot 4.21 and WAHA (GOWS engine) in Docker and n8n 2.50: a WhatsApp message posted to workflow 07 opened a conversation in the Chatwoot "WhatsApp" inbox, a second message joined it, a message with a wrong token was ignored, and a coach's reply reached WAHA's send endpoint through workflow 09. The same day, on a Mac with the gym's WhatsApp linked, a real message from another phone arrived in the Chatwoot inbox. Automatic messages were tested locally with `GEMINI_MOCK=true` and a stand-in for WAHA: timings and fees questions were answered and sent once, a diet question and a photo got one thank-you, a second message within two hours and a message after a coach's reply got none, and with the API stopped the message still reached Chatwoot.
- Photos and files sent on WhatsApp show in Chatwoot as a note; the coach opens them on the gym phone. Files a coach attaches in Chatwoot are not forwarded; the member gets a note to ask at the front desk.
- The Chatwoot chat bubble is not on the live website: Chatwoot runs only on the local computer.
- The 248 seed foods were drafted by AI and then checked (see Food numbers). Cooked dishes vary by recipe and PKR prices by area; adjust them in the owner's Food list screen for a real gym.

## Known risks

- Hostinger stops a Node.js Web App after a while without traffic and starts it again on the next request, so the first request can be slow. The interface shows a clear message if a request times out.
- The support hub and the schedules work only while the computer, Docker Desktop and n8n are on. Chatwoot and WAHA need several GB of memory.
- WAHA uses an unofficial WhatsApp connection; WhatsApp can restrict a number that sends a lot, so keep its use light.
- Personal Gmail has a daily sending limit (about 500 emails), and Google may block sign-ins from unusual servers. If emails stop, check the Gmail account's security alerts and Google's current limits.
- Gemini free-tier quotas can run out. Meal parsing then falls back to manual search, and the chatbot says it cannot answer right now. Every WhatsApp text message also uses one Gemini call; when the quota is out, the message waits for a coach with the thank-you.

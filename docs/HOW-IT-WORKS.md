# How Prime-it works

Study notes. Everything here is what the code does today.

## The parts

| Part | Where | What it does |
|---|---|---|
| Main process (Electron) | `src/main` | Makes the window, shrinks it to a side panel or tiny window, saves data to disk, checks for updates |
| Preload | `src/preload/index.ts` | The only door between page and computer: a fixed list of channel names |
| Renderer (React) | `src/renderer/src` | Every screen |
| State | `store/useTaskStore.ts`, `store/useUserStore.ts` | Zustand stores, saved after each change |
| Pure rules | `lib/logic.ts` | Dates, streaks, points, rollover, merging two copies. No side effects, so easy to test |
| Database | Supabase (Postgres) | Accounts, plans, licence keys, one cloud copy per person |
| Webhook | `supabase/functions/lemonsqueezy-webhook` | Turns card-payment events into a plan |
| Website | `website` | The landing page and, in `website/demo`, the app built without Electron |

The window runs with `contextIsolation: true` and `nodeIntegration: false`, so page code cannot reach Node. It does run with `sandbox: false`, because the preload is an ES module. `store.ts` accepts only two storage keys, `open-external` opens only `https` links, and the window never navigates away from the app.

## How data flows

1. You press Add. The page calls `addTask` in the task store.
2. The store changes, React redraws, and Zustand's `persist` writes the whole store out.
3. In the desktop app that goes through the preload to `electron-store`, a JSON file in the app's data folder (not encrypted). In the browser demo it goes to `localStorage`.
4. With Pro and a signed-in account, sync copies it to the cloud (below).

No bridge object (`window.ipcRenderer`) means "demo": sample data, a made-up user, no account, no payments, nothing sent to an AI.

Rules worth knowing:

- **Timer.** It stores the moment it counted up to (`since`) and works from the real clock, so a slow tick loses nothing. A gap over 5 minutes (sleep, closed app) pauses it and asks "were you working?".
- **Rollover.** An unfinished Today task moves to This Week the next day; a This Week task goes to Later after a week; a task due today comes to Today.
- **Points.** Easy 10, medium 25, hard 50, once per task. A streak multiplies them: 1.25 from 3 days, 1.5 from 7, 2 from 14. Levels come from a table of thresholds.
- **Shared computer.** Each account's data is kept apart (`switchOwner` moves the other account into a "vault").
- **Backup.** A JSON file. Loading it merges, removes nothing, and can be undone.

## Database

| Table | Columns that matter | Who may do what |
|---|---|---|
| `subscriptions` | `id` (= user id), `status`, `variant_id`, `customer_id`, `order_id`, `renews_at` | A user may only read their own row. Only the key function and the webhook write |
| `license_keys` | `key`, `status` (active / used), `user_id`, `used_at` | The app has no access at all |
| `user_data` | `user_id`, `data` (all of one person's data as JSON, under 5 MB), `updated_at` | Read and delete own row; insert and update own row only with an active subscription |
| `tasks`, `lists`, `focus_sessions`, `user_settings` | from an earlier design | Created by `03`, with own-row policies. **The app does not use them** |

Row level security (RLS) means Postgres itself checks every row against `auth.uid()`, the signed-in user's id. The app's "anon" key is public by design; RLS is what protects the data.

The migrations in `supabase/migrations` run in order. `12` and `13` are applied to the live project:

- `12` removed the policies that let a user give themselves Pro, list licence keys or read other people's profiles; deleted the public test keys; rewrote `claim_license_key` and `check_subscription`; added `user_data`.
- `13` stopped signed-out visitors from reading tables and calling the sign-up trigger functions, and fixed `search_path` on those functions.

Two functions are `security definer` (they run with the owner's rights), so each checks the caller itself and has an empty `search_path`:

- `claim_license_key(p_key)`: needs a signed-in user, marks an active key used in one `UPDATE` (so two people cannot both claim it), then writes a lifetime subscription.
- `check_subscription(p_user_id)`: answers only about the caller.

`tests/security.test.ts` runs all migrations on an in-memory Postgres (PGlite) with a stand-in for Supabase's `auth` schema and then tries to cheat.

## Payment

**Automatic UPI, with no payment company.** A UPI ID cannot tell a program that money arrived, but the owner's phone can: it gets a Google Pay notification (or a bank SMS).

1. The app asks the `pay` function what to pay. Each waiting buyer gets an amount nobody else has, from ₹398.01 to ₹398.99, and the QR code carries it.
2. The buyer scans and pays with any UPI app.
3. The owner's phone forwards the "money received" notification or SMS to the same function, at an address that holds a secret key.
4. The function reads the amount and, from an SMS, the 12-digit bank reference. A notification has none, so one amount counts once in ten minutes. `upi_paid` in the database turns Pro on for the buyer waiting on that amount. Each reference counts once.
5. The app asks every 5 seconds while the Pro screen is open, and once at the next start.

**Setting up the phone, once.** Copy `key` from the `upi_phone` table. The address is `https://<project>.supabase.co/functions/v1/pay?key=<key>`, and the SMS text is sent to it as the body of a POST. Android with Google Pay: MacroDroid, trigger "Notification received" from Google Pay, action "HTTP request", POST the notification title and text. With bank SMS: an SMS forwarder, or on iPhone a Shortcuts automation. Automatic payment appears in the app after the first message that can be read.

**Limits.** If the phone is off, nothing is confirmed until the SMS is forwarded. A buyer who changes the amount must be checked by hand. Anyone holding the key could fake a payment, so keep it private; to change it, edit the row.

**UPI (checked by hand).** The fallback until a phone is set up. The Pro screen shows a UPI QR code with the price (₹399). The buyer pays, emails a screenshot to the support address, the owner checks the payment, adds a key in the Supabase SQL editor (`insert into public.license_keys (key) values ('...');`) and emails it. The buyer types it in and the app calls `claim_license_key`. The app has no key generator.

**Card (LemonSqueezy), optional.** The "Pay by card" button appears only when the build has `VITE_LEMONSQUEEZY_MONTHLY_URL` or `..._YEARLY_URL`. **The installer workflow sets neither, so released installers do not show it.** The flow, if set up:

1. The app opens the checkout page with the user id in `checkout[custom][user_id]`.
2. LemonSqueezy calls the webhook. It checks the `x-signature` header (HMAC-SHA256 of the body with `LEMONSQUEEZY_WEBHOOK_SECRET`).
3. Only variant ids listed in `LEMONSQUEEZY_VARIANT_IDS` count. It writes `subscriptions` with the service role key.
4. A cancelled or late subscription stays active until it expires. A lifetime licence is never overwritten. Refund events are ignored.

**What Pro really protects.** Cloud writes are checked by the database. The AI coach and longer reports are locked only in the app, so someone who edits their local data could unlock them.

## AI coach

- The user pastes their own Google Gemini key. It is kept in `localStorage` on that computer (plain text) and removed on log out.
- `services/ai/context.ts` builds a short text: streak, minutes worked today, today's open and finished task titles.
- `services/ai/gemini.ts` sends that as the system instruction, plus the chat, straight from the app to Google (`gemini-flash-latest`). No server of ours is in between.
- Errors 400, 401 and 429 are turned into plain messages. The chat is kept in memory only.

## Cloud sync

`lib/sync.ts`, Pro only. It runs at start, every 30 seconds if something changed, every 5 minutes anyway, and on "Sync now".

1. Read the account's row.
2. Merge it with local data (`mergeData`): for each task, list and session the newer `updatedAt` wins; deletes are remembered with a time so they stay deleted; points, finished tasks and focus time are added on top of what both sides last agreed on (`syncBase`).
3. Write back only if different.

Known limit: the same task finished on two offline devices counts twice.

## Motion

- **App:** CSS animations plus a small helper, `lib/fx.ts`, using the browser's Web Animations API (confetti, flying words, cards flying between columns). Every effect ignores the pointer, so it never delays a click. "Reduce motion" turns them off.
- **Website:** plain HTML, CSS and JavaScript with GSAP ScrollTrigger (local files). The dial is an SVG drawn by `site.js`: the red wedge is one path redrawn each frame with `requestAnimationFrame`. The three steps are pinned, and each colour card slides over the last. The coach answers on the page are fixed examples, not live AI. With reduced motion nothing is pinned or animated.

## Build and release

- `npm run dev` runs Vite and Electron together. `npm run build` type-checks, builds and packages with electron-builder.
- `.github/workflows/installers.yml`: on pushes to main and pull requests, Windows and macOS machines run lint, tests, a smoke test that opens the real app (`tests/smoke.mjs`), then build installers. A `v*` tag publishes them as a GitHub release. File names carry no version, so the website can link to `releases/latest/download/...`.
- `.github/workflows/keep-awake.yml`: asks the database one question twice a week, because a free Supabase project pauses after a quiet week. GitHub stops the schedule after 60 days without a commit.
- `.github/workflows/pages.yml`: on a push to main, builds the demo and deploys `website` to GitHub Pages.
- Public settings (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_UPI_ID`, `VITE_PAYEE_NAME`) are built into the app. Secrets must never be put in a `VITE_` variable.
- The app checks GitHub releases for updates and asks before restarting.
- In the desktop app, the "Well done" screen loads a GIF from giphy.com; offline it is simply left out.

## What is not tested

- Screens have no automated tests beyond the desktop smoke test's main path. Animations have none.
- A real payment, and a real bank SMS reaching the server, the deployed webhook (only its decision function, `event.ts`, is tested) and a real Gemini reply.
- Sync against the live database with two real computers (the merge rules are tested).
- Installing the update on a real machine. Installers are unsigned, and macOS auto-update needs signing.
- Voice typing, which depends on the system.

## Ten interview questions

1. **Why Electron?** One React codebase for Windows and Mac, and real window control: always-on-top, resizing to a tiny timer.
2. **How is the page kept away from the computer?** Context isolation, no Node in the renderer, and a preload that allows only named channels.
3. **How does the timer stay right if the computer sleeps?** It counts from wall-clock timestamps and asks about long gaps instead of guessing.
4. **What stops someone giving themselves Pro?** RLS gives users read-only access to `subscriptions`; only a checked database function and the signed webhook write it.
5. **The anon key is in the app. Is that a leak?** No. It only identifies the project; RLS decides what each signed-in user can touch.
6. **What does `security definer` risk?** It bypasses RLS, so the function must check `auth.uid()` itself and fix its `search_path`.
7. **How does sync resolve conflicts?** Per item, newest edit wins; tombstones for deletes; counters add their differences from the last agreed values.
8. **How do you know a webhook call is real?** HMAC-SHA256 over the raw body with a shared secret, then a check of the product id.
9. **What would you improve?** Automate the UPI check with a payment gateway, check Pro on a server for the AI coach, code-sign installers, add screen tests.
10. **How are animations kept smooth and harmless?** Mostly `transform` and `opacity`, nothing that captures the pointer, and a full reduced-motion fallback.

## The colours: a kitchen timer

The subject is a timer, so the colours come from one: tomato red and deep teal (opposites on the colour wheel, so they contrast strongly), with marigold, mint and cream to support them. They are used as large solid blocks, one per part of the page, and never blended, because mixing opposites gives brown.

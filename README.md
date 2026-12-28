# Prime-it

**Do one thing at a time.** A day planner for Windows and Mac: write it down, run a timer in a small always-on-top window, press Done, and see where the day went.

[Website](https://sps-exe.github.io/Prime-it/) · [Try it in your browser](https://sps-exe.github.io/Prime-it/demo/) (sample data) · [Releases](https://github.com/sps-exe/Prime-it/releases) · [How it works](docs/HOW-IT-WORKS.md)

![Prime-it home screen with sample data](website/dashboard.png)

![A list board with Later, This Week, Today and Done](website/img/tasks.png)

<p>
  <img src="website/img/focus.png" width="260" alt="The focus panel with a countdown disc">
  <img src="website/img/done.png" width="260" alt="The Well done screen">
</p>

## What it does

- Lists with a board: Later, This Week, Today, Done. Notes, small steps, due dates, voice typing where the system allows it.
- Timer as a side panel or tiny window, breaks, points, levels, streaks, activity map, reports with PDF.
- Backup file you can save and load.
- Pro (₹399 once: pay with any UPI app and it turns on by itself when the bank's SMS arrives, or with a key sent by hand): AI coach with your own Google Gemini key, reports for all history, cloud sync.
- Motion that follows what you do: cards fly between columns, finishing throws confetti, levelling up fills the screen. All of it is switched off by the system's "reduce motion" setting.

## Run it

```bash
npm install
npm run dev          # the desktop app
npm test && npm run lint
npm run build:demo   # the browser demo, into website/demo
npm run build        # installers, in release/
```

Node 22.6 or newer. Accounts and Pro need a Supabase project: copy `.env.example` to `.env` and run the files in `supabase/migrations` in order. Without it the app works on one computer, with no sign-in.

Built with Electron, React, TypeScript, Vite, Zustand, Tailwind and Supabase. The website is plain HTML, CSS and JavaScript with [GSAP](https://gsap.com) (in `website/vendor`, under GSAP's own licence). Installers are not code-signed, so Windows and macOS warn on first start.

Copyright © 2026 Prime-it. All rights reserved.

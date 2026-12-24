# Prime-it

**Master your chaos.** A desktop app for Windows and Mac: plan tasks, do one at a time with a timer in a small always-on-top window, and see your progress.

[Website](https://sps-exe.github.io/Prime-it/) · [Try it in your browser](https://sps-exe.github.io/Prime-it/demo/) (sample data) · [Releases](https://github.com/sps-exe/Prime-it/releases)

![Prime-it home screen with sample data](website/dashboard.png)

## What it does

- Lists with a board: Later, This Week, Today, Done. Notes, small steps, due dates, voice typing where the system allows it.
- Timer as a side panel or tiny window, breaks, points, levels, streaks, activity map, reports with PDF.
- Backup file you can save and load.
- Pro (₹399 once, UPI, key sent by hand): AI coach with your own Google Gemini key, reports for all history, cloud sync.

## Run it

```bash
npm install
npm run dev          # the desktop app
npm test && npm run lint
npm run build        # installers, in release/
```

Node 22.6 or newer. Accounts and Pro need a Supabase project: copy `.env.example` to `.env` and run the files in `supabase/migrations` in order. Without it the app works on one computer, with no sign-in.

Built with Electron, React, TypeScript, Vite, Zustand, Tailwind and Supabase. Installers are not code-signed, so Windows and macOS warn on first start.

Copyright © 2026 Prime-it. All rights reserved.

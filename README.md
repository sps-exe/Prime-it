# Prime-it

For students with a long list and only a few free hours. Prime-it shows what fits today, times one task at a time, and learns how far off your guesses are.

**Try it: https://sps-exe.github.io/Prime-it/** (no account, nothing to install)

![A green hand pump on a pink wall fills clay pots. Each pot is a task. Below the ground, the hours left today run out before the last pot](docs/app.webp)

*The example day that comes with the app. The tasks are made up.*

An old hand pump gives nothing until you pour a little water in first. That is called priming. A day is the same: a few minutes of planning, then it runs.

## What it does

- Each task is a clay pot. A longer task is a bigger pot, and the water in it is the time you really worked
- You say how much time you have today. If the pots need more water than that, it shows which ones stay empty and suggests what to move to later
- It compares your last ten timed tasks with your guesses. If they took 1.4 times as long, a guess of 30 minutes counts as 42 in today's plan
- The timer stays right when the computer sleeps, the tab is hidden, the page reloads or the clock changes. After a long gap it asks what you were doing instead of guessing
- Tasks you did not finish are shown the next morning: today, later, or drop
- Past days show the time you had next to the time you worked
- A big task can be split into steps. You write them, or Google Gemini suggests them if you add your own key
- Backup to a file, and load it again on another computer

## How it works

![Three timers go through the same event. Only Prime-it is right every time](docs/how.webp)

The timer does not count ticks, and it does not subtract the start time from the end time. Both go wrong, and [How it works](https://sps-exe.github.io/Prime-it/#how) lets you try it. Instead, once a second it adds the time that passed since the last tick and saves:

- A hidden tab wakes only once a minute. The next tick simply adds a longer piece.
- A gap over 3 minutes means the computer was asleep or the page was closed. The timer stops and asks.
- If the wall clock and the computer's own stopwatch disagree, the clock was changed. The stopwatch is used.
- Two open tabs share the same "last tick", so nothing is counted twice.

All rules are in `day.ts`, as functions that take the state and return a new one. They know nothing about the screen, so the tests can run a whole day in a moment.

| File | Purpose |
| --- | --- |
| `src/renderer/src/day.ts` | Tasks, timer, plan, midnight, guesses, reading saved data |
| `src/renderer/src/store.ts` | Saving, keeping tabs in step, the bell |
| `src/renderer/src/Scene.tsx` | The pump, the pots and the hours under the ground |
| `src/renderer/src/timers.ts` | The three timers in "Try to break the timer" |
| `src/main/`, `src/preload/` | The desktop window |
| `tests/` | Tests for the rules, the three timers, Gemini's answers and the desktop window |

Built with React, TypeScript, Zustand, Vite and Electron. The website is one HTML file, so a browser never mixes an old page with new code.

## Run it

Needs [Node.js](https://nodejs.org) 22.18 or newer.

```bash
git clone https://github.com/sps-exe/Prime-it.git
cd Prime-it
npm install
npm run dev            # in the browser
npm run dev:desktop    # as a desktop app
npm run installer      # makes an installer for your system
npm test
```

The desktop app is the same page in its own window. It adds a small timer window that stays on top of other apps, and brings over tasks from version 1.

## Your data

The list is kept in the browser, or in the desktop app's own folder. There is no server. Only "Suggest steps" sends something out: that task's title and minutes, to Google, with your key.

## Limits

- Clearing the browser's data deletes your list. Save a backup.
- Nothing syncs between devices.
- In a hidden browser tab the bell can ring up to a minute late. The counted minutes are still right.
- On a Mac or Linux the browser's stopwatch stands still during sleep. There the timer does not ask: it leaves the sleep out and carries on.
- The desktop window has not been opened since the rewrite. Its code builds and is tested against a stand-in for Electron, not on a real screen.
- It does not block other apps or websites.
- Version 1 had accounts, paid plans and an AI chat. They are gone, because lists were never really synced and none of it helped plan a day. The version 1 installers under Releases are the old app.

The fonts, Yatra One and Mukta, are under the SIL Open Font License.

import { useState } from 'react';
import { exampleDay } from './example.ts';
import { addTask, emptyState, formatClock, formatMinutes, GAP_SECS, planDay, setRoom, tasksIn, trackRecord, type State } from './day.ts';
import { Hours, Pot } from './Scene.tsx';
import { CASES, runCase } from './timers.ts';

const EXAMPLE = exampleDay(Date.now());

export function How({ s }: { s: State }) {
  return (
    <div className="page">
      <h1>How it works</h1>
      <p>Most to-do lists let you write down ten hours of work for a three hour evening. Prime-it does the sum before you start, and then checks it against what really happened.</p>
      <Fit s={s} />
      <Timers />
      <h2>What happens at midnight</h2>
      <p>The day changes at midnight on your own computer. If you work from 11:50 pm to 12:20 am, 10 minutes go to the first day and 20 to the next. Tasks you did not finish are not moved or deleted on their own: next time you open Prime-it, it shows them one by one and you pick today, later, or drop.</p>
      <h2>Where your list is kept</h2>
      <p>In this browser&rsquo;s storage, or in the desktop app&rsquo;s own folder. There is no server and no account. Only if you add your own Gemini key and press &ldquo;Suggest steps&rdquo; are that task&rsquo;s title and minutes sent to Google.</p>
    </div>
  );
}

function Fit({ s }: { s: State }) {
  const own = tasksIn(s, 'today').filter((t) => t.spent < t.goal * 60).slice(0, 5);
  const yours = own.length > 2 && !s.example;
  const mine = yours ? own : tasksIn(EXAMPLE, 'today');
  const [hours, setHours] = useState(3);
  const [times, setTimes] = useState(trackRecord(s)?.times ?? 1.4);
  const base = setRoom(mine.reduce((all, t) => addTask(all, t.id, t.title, Math.ceil(t.goal - t.spent / 60)), emptyState(0)), hours * 60);
  // The same function that plans your day, once with plain guesses and once with corrected ones.
  const plain = planDay(base);
  const real = planDay({ ...base, tasks: base.tasks.map((t) => ({ ...t, guess: Math.ceil(t.guess * times - 1e-9), goal: Math.ceil(t.guess * times - 1e-9) })) });
  const dry = real.items.filter((i) => i.gets < i.need);
  return (
    <section>
      <h2>Why it tells you to move things</h2>
      <p>{yours ? 'These are your own tasks for today.' : 'Four made-up tasks for one evening.'} Move the two sliders and watch which pots get water.</p>
      <div className="sliders">
        <label><span>You have <b>{formatMinutes(hours * 60)}</b></span><input type="range" min={0.5} max={8} step={0.5} value={hours} onChange={(e) => setHours(Number(e.target.value))} /></label>
        <label><span>Things take you <b>{times} times</b> your guess</span><input type="range" min={0.5} max={3} step={0.1} value={times} onChange={(e) => setTimes(Number(e.target.value))} /></label>
      </div>
      <h3>What a plain list tells you</h3>
      <p>{formatMinutes(plain.total)} of guesses in {formatMinutes(hours * 60)}. {plain.over ? `${formatMinutes(plain.over)} too much.` : 'Looks fine.'}</p>
      <h3>What really happens</h3>
      <ol className="pots how-pots">
        {real.items.map((i) => (
          <li key={i.task.id}>
            <Pot minutes={i.need} full={i.gets / i.need} dry={!i.gets} />
            <span className="tag"><b>{i.task.title}</b> {Math.ceil(i.task.goal)} min, gets {i.gets}</span>
          </li>
        ))}
      </ol>
      <Hours plan={real} />
      <p className="result">
        {dry.length
          ? <>The hours run out during <b>{dry[0].task.title}</b>. Without this sum you would find out at the end of the day, and the tasks left over are simply the ones at the bottom. With it, you choose now what can wait.</>
          : <>Everything fits, with {formatMinutes(-real.total + hours * 60)} to spare. Prime-it says &ldquo;It fits&rdquo; and lets you start.</>}
      </p>
    </section>
  );
}

function Timers() {
  const [picked, setPicked] = useState(CASES[0]);
  const r = runCase(picked);
  const rows = [
    { name: 'Counts its own ticks', how: 'Adds 1 every time the page wakes up. The first Prime-it did this.', secs: r.counted },
    { name: 'Looks at the clock', how: 'Takes the time now minus the start time.', secs: r.clock },
    { name: 'Prime-it', how: r.asked ? 'Adds the time since the last tick, but asks after a long gap.' : 'Adds the time since the last tick, checked against a stopwatch.', secs: r.ours },
  ];
  return (
    <section>
      <h2>Try to break the timer</h2>
      <p>A timer sounds easy, until the computer sleeps. Pick something that happens in real life. Three timers run through it, and the numbers come from the code of this app.</p>
      <div className="row" role="group" aria-label="What happens">
        {CASES.map((c) => <button key={c.id} aria-pressed={c === picked} onClick={() => setPicked(c)}>{c.button}</button>)}
      </div>
      <div className="try" aria-live="polite">
        <ol className="story">
          {picked.story.map(([at, what]) => <li key={at}><b>{at}</b> {what}</li>)}
          <li><b>Truth</b> You worked {picked.worked} minutes.</li>
        </ol>
        <ul className="verdicts">
          {rows.map((row) => {
            const off = Math.round(row.secs / 60) - picked.worked;
            return (
              <li key={row.name} className={off ? 'wrong' : 'right'}>
                <Pot minutes={30} full={row.secs / 1800} />
                <div>
                  <b>{row.name}: {formatClock(row.secs)}</b>
                  <span>{row.how}</span>
                  <strong>{off ? `Wrong by ${Math.abs(off)} minutes` : 'Right'}</strong>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="result">
        {r.asked > 0 && <>The gap was {formatMinutes(r.asked / 60)}. That is longer than {GAP_SECS / 60} minutes, so Prime-it stopped and asked &ldquo;Were you working on this?&rdquo; You said no, and the lunch was left out. </>}
        {picked.id === 'hidden' && <>A tick can be a whole minute late here, so counting ticks misses almost everything. </>}
        {picked.id === 'clock' && <>The wall clock says an hour passed, the computer&rsquo;s stopwatch says one second. When they disagree, Prime-it believes the stopwatch. </>}
        {picked.id === 'reload' && <>The other two keep their number only in the page&rsquo;s memory. Prime-it saves after every second, so it carries on where it was. </>}
        A wrong timer spoils more than one task, because tomorrow&rsquo;s plan is built on these minutes.
      </p>
    </section>
  );
}

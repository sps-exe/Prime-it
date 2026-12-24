import { useEffect, useRef, useState } from 'react';
import {
  answerGap, dayDate, doneOn, finish, formatClock, formatMinutes, moveTask, pause, planDay, removeTask, secsOn, setRoom, start, takeBreak, tasksIn,
  trackRecord, type State, type Task,
} from './day.ts';
import { exampleDay, exampleLater } from './example.ts';
import { How } from './How.tsx';
import { Amount, Past } from './Past.tsx';
import { Hours, Scene } from './Scene.tsx';
import { AddTask, TaskRow } from './Tasks.tsx';
import { change, desktop, dropDamaged, eraseAll, getDamaged, saveFile, useDay } from './store.ts';

const HOURS = [30, 60, 90, 120, 180, 240, 360];
const PICTURE = exampleLater(Date.now());

const begin = (id: string) => change((s, now) => start(s, id, now));

const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Always one question or one thing to do. */
function NextStep({ s, onRemove, setSmall }: { s: State; onRemove: (t: Task) => void; setSmall?: (small: boolean) => void }) {
  const plan = planDay(s);
  const today = tasksIn(s, 'today');
  const left = tasksIn(s, 'left');
  const current = today.find((t) => t.id === (s.run ?? s.gap)?.taskId);
  const next = today[0];
  const small = setSmall && <button onClick={() => setSmall(true)}>Small window on top</button>;

  if (s.gap && current) return <Gap key={s.gap.from} s={s} task={current} />;
  if (s.run && current) {
    return (
      <>
        <h1 className="running-title">{current.title}</h1>
        <p className="clock" role="timer">{formatClock(current.goal * 60 - current.spent)}</p>
        <p>left of {formatMinutes(current.goal)}. Every minute you work goes into the pot.</p>
        <div className="row">
          <button className="main" onClick={() => change((x, now) => finish(x, current.id, now))}>Done</button>
          <button onClick={() => change(pause)}>Pause</button>
          <button onClick={() => change((x, now) => takeBreak(x, 5, now))}>5 minute break</button>
          {small}
        </div>
      </>
    );
  }
  if (s.rest) {
    return (
      <>
        <h1>Take a break.</h1>
        <p className="clock" role="timer">{formatClock(s.rest.left)}</p>
        <p>A bell rings when it is over. Nothing is counted until you start again.</p>
        <div className="row">
          {next && <button className="main" onClick={() => begin(next.id)}>Back to {next.title}</button>}
          <button onClick={() => change(pause)}>End the break</button>
        </div>
      </>
    );
  }
  if (left.length) {
    const from = s.leftFrom && dayDate(s.leftFrom).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
    return (
      <>
        <h1>A new day.</h1>
        <p>{left.length === 1 ? 'This was' : 'These were'} not finished{from ? ` on ${from}` : ''}. Is it still worth doing?</p>
        <ul className="left-list">
          {left.map((t) => (
            <li key={t.id}>
              <b>{t.title}</b>
              <div className="row">
                <button onClick={() => change((x) => moveTask(x, t.id, 'today'))} aria-label={`Do ${t.title} today`}>Today</button>
                <button onClick={() => change((x) => moveTask(x, t.id, 'later'))} aria-label={`Do ${t.title} later`}>Later</button>
                <button onClick={() => { onRemove(t); change((x) => removeTask(x, t.id)); }} aria-label={`Drop ${t.title}`}>Drop it</button>
              </div>
            </li>
          ))}
        </ul>
      </>
    );
  }
  if (!today.length) {
    const done = doneOn(s, s.day).length;
    if (done) {
      return (
        <>
          <h1>Every pot is full.</h1>
          <p>{done} {done === 1 ? 'task' : 'tasks'} finished, {formatMinutes(secsOn(s, s.day) / 60)} of timed work. Stop here, or add one more.</p>
          <AddTask />
        </>
      );
    }
    return (
      <>
        <h1>Prime your day, then start it.</h1>
        <p>An old hand pump needs a little water before it gives any. A day is the same. Write down what you want to do, see what fits in the hours you have, then start the timer.</p>
        <AddTask first />
        {!s.tasks.length && <p className="aside">Just looking? <button className="link" onClick={() => change((_, now) => exampleDay(now))}>Try it with an example day</button></p>}
      </>
    );
  }
  if (plan.room === undefined) {
    return (
      <>
        <h1>How much time do you really have today?</h1>
        <p>Leave out classes, food and travel. You can change it later.</p>
        <div className="row">{HOURS.map((m) => <button key={m} onClick={() => change((x) => setRoom(x, m))}>{formatMinutes(m)}</button>)}</div>
        <AddTask focus={today.length === 1} />
      </>
    );
  }
  if (next.spent >= next.goal * 60) {
    return (
      <>
        <h1>The pot is full. Is it finished?</h1>
        <p>{next.title} has had its {formatMinutes(next.goal)}.</p>
        <div className="row">
          <button className="main" onClick={() => change((x, now) => finish(x, next.id, now))}>Yes, done</button>
          <button onClick={() => begin(next.id)}>I need 10 more minutes</button>
        </div>
      </>
    );
  }
  const last = today[today.length - 1];
  if (plan.over > 0 && today.length > 1) {
    return (
      <>
        <h1>That is <Amount minutes={plan.over} /> too much.</h1>
        <Sum s={s} />
        <div className="row">
          <button className="main" onClick={() => change((x) => moveTask(x, last.id, 'later'))}>Move {last.title} to later</button>
          <button onClick={() => begin(next.id)}>Start anyway</button>
        </div>
      </>
    );
  }
  return (
    <>
      <h1>{plan.over > 0 ? 'This one is bigger than your day.' : next.spent ? 'Ready to go on?' : 'It fits. Time to start.'}</h1>
      <Sum s={s} />
      <div className="row">
        <button className="main" onClick={() => begin(next.id)}>{next.spent ? 'Carry on with' : 'Start with'} {next.title}</button>
      </div>
    </>
  );
}

/** How the total was worked out, with the numbers of this day. */
function Sum({ s }: { s: State }) {
  const plan = planDay(s);
  const record = trackRecord(s);
  const guessed = plan.items.reduce((sum, i) => sum + Math.max(0, Math.ceil(i.task.goal - i.task.spent / 60 - 1e-9)), 0);
  return (
    <p>
      You guess {formatMinutes(guessed)}.{' '}
      {record && record.times !== 1 && <>But your last {record.tasks.length} timed tasks took {record.times} times your guess, so this is more like <b>{formatMinutes(plan.total)}</b>.{' '}</>}
      You have {formatMinutes(plan.room!)}.
    </p>
  );
}

function Gap({ s, task }: { s: State; task: Task }) {
  const away = Math.round(s.gap!.secs / 60);
  const [minutes, setMinutes] = useState(String(Math.min(away, Math.max(1, Math.ceil(task.goal - task.spent / 60)))));
  return (
    <>
      <h1>Were you working on this?</h1>
      <p>The last sign of life was at {time(s.gap!.from)}. For {formatMinutes(away)} the computer was asleep or Prime-it was closed, so {task.title} was stopped.</p>
      <form className="add" onSubmit={(e) => { e.preventDefault(); change((x) => answerGap(x, Number(minutes))); }}>
        <label><span>Minutes I did work</span><input type="number" min={0} max={away} value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
        <button className="main">Count these</button>
        <button type="button" onClick={() => change((x) => answerGap(x, 0))}>I was away, count none</button>
      </form>
    </>
  );
}

/** Buttons change place after a click. The second half of a double click must not press the one that took its place. */
function oneClick(e: React.MouseEvent) {
  const button = (e.target as Element).closest('button');
  if (e.detail > 1 && button && !button.closest('.hours')) {
    e.preventDefault();
    e.stopPropagation();
  }
}

const PAGES = [['', 'Today'], ['past', 'Past days'], ['how', 'How it works']] as const;
const readPage = () => PAGES.find(([hash]) => hash === location.hash.slice(1))?.[0] ?? '';

export function App() {
  const { s, saved } = useDay();
  const [page, setPage] = useState(readPage);
  const [small, setSmallState] = useState(false);
  const [removed, setRemoved] = useState<{ task: Task; at: number } | null>(null);
  const [damaged, setDamaged] = useState(getDamaged);
  const main = useRef<HTMLElement>(null);
  const sign = useRef<HTMLDivElement>(null);
  const said = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const go = () => { setPage(readPage()); main.current?.focus({ preventScroll: true }); scrollTo(0, 0); };
    addEventListener('hashchange', go);
    return () => removeEventListener('hashchange', go);
  }, []);
  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(() => setRemoved(null), 10_000);
    return () => clearTimeout(timer);
  }, [removed]);

  const working = s.run && s.tasks.find((t) => t.id === s.run!.taskId);
  const title = working ? `${formatClock(working.goal * 60 - working.spent)} ${working.title}` : s.rest ? `${formatClock(s.rest.left)} break` : 'Prime-it: plan a day that fits';
  useEffect(() => { document.title = title; }, [title]);

  // When the next step changes, the button just pressed is gone: move on to the new heading and say it aloud.
  useEffect(() => {
    const heading = sign.current?.querySelector('h1');
    if (!heading || !said.current || said.current.dataset.last === heading.textContent) return;
    if (said.current.dataset.last) {
      said.current.textContent = heading.textContent;
      if (document.activeElement === document.body) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
    said.current.dataset.last = heading.textContent!;
  });

  const onRemove = (task: Task) => setRemoved({ task, at: s.tasks.indexOf(task) });
  const setSmall = desktop && ((on: boolean) => { void desktop!.setSmall(on); setSmallState(on); });
  const today = tasksIn(s, 'today');
  const later = tasksIn(s, 'later');
  const done = doneOn(s, s.day);
  const fresh = !s.tasks.length;
  const plan = planDay(s);

  if (small && setSmall) {
    return (
      <main className="small">
        <b>{working?.title ?? (s.rest ? 'Break' : 'Not running')}</b>
        <p className="clock">{working ? formatClock(working.goal * 60 - working.spent) : s.rest ? formatClock(s.rest.left) : today[0]?.title ?? 'All done'}</p>
        <div className="row">
          {working ? <button className="main" onClick={() => change(pause)}>Pause</button> : today[0] && !s.gap && <button className="main" onClick={() => begin(today[0].id)}>Start</button>}
          <button onClick={() => setSmall(false)}>Big window</button>
        </div>
      </main>
    );
  }

  return (
    <>
      <header>
        <a className="brand" href="#" onClick={(e) => { e.preventDefault(); location.hash = ''; }}>Prime-it</a>
        <nav aria-label="Pages">
          {PAGES.map(([hash, name]) => <a key={hash} href={`#${hash}`} aria-current={page === hash ? 'page' : undefined}>{name}</a>)}
        </nav>
      </header>
      {!saved && <p className="notice" role="alert">This browser is not letting Prime-it save. You can use it, but the list is gone when you close the page.</p>}
      {damaged && (
        <p className="notice" role="alert">
          Your saved list was damaged and could not be opened. The damaged copy is still here.{' '}
          <button className="link" onClick={() => saveFile('prime-it-damaged.txt', damaged)}>Save it as a file</button>{' '}
          <button className="link" onClick={() => { dropDamaged(); setDamaged(null); }}>Delete it</button>
        </p>
      )}
      {s.example && page !== 'how' && (
        <p className="notice">This is an example with made-up tasks. <button className="link" onClick={eraseAll}>Clear it and start mine</button></p>
      )}
      <main ref={main} tabIndex={-1} onClickCapture={oneClick}>
        {page === 'past' && <Past s={s} />}
        {page === 'how' && <How s={s} />}
        {page === '' && (
          <>
            <section className="wall">
              <div className="sign" ref={sign}><NextStep s={s} onRemove={onRemove} setSmall={setSmall} /></div>
              <div className="picture">
                <Scene s={fresh ? PICTURE : s} example={fresh} />
                {fresh && <p className="caption">An example: each pot is a task, and the water in it is time you worked.</p>}
              </div>
            </section>
            {(fresh || plan.room !== undefined) && (
              <Hours plan={fresh ? planDay(PICTURE) : plan}>
                {!fresh && (
                  <div className="row">
                    <button disabled={plan.room! <= 15} onClick={() => change((x) => setRoom(x, planDay(x).room! - 15))} aria-label="15 minutes less">Less</button>
                    <button onClick={() => change((x) => setRoom(x, planDay(x).room! + 15))} aria-label="15 minutes more">More</button>
                  </div>
                )}
              </Hours>
            )}
            {!fresh && (
              <div className="lists">
                <section>
                  <h2>Today</h2>
                  {today.length ? <ul>{today.map((t) => <TaskRow key={t.id} task={t} s={s} onRemove={onRemove} />)}</ul> : <p>Nothing left for today.</p>}
                  {today.length > 0 && plan.room !== undefined && <AddTask />}
                </section>
                {later.length > 0 && (
                  <section>
                    <h2>Later</h2>
                    <ul>{later.map((t) => <TaskRow key={t.id} task={t} s={s} onRemove={onRemove} />)}</ul>
                  </section>
                )}
                {done.length > 0 && (
                  <section>
                    <h2>Done today</h2>
                    <ul>{done.map((t) => <TaskRow key={t.id} task={t} s={s} onRemove={onRemove} />)}</ul>
                  </section>
                )}
              </div>
            )}
          </>
        )}
      </main>
      <p className="unseen" role="status" ref={said} />
      <div className="undo" role="status">
        {removed && (
          <p>Removed {removed.task.title}. <button onClick={() => {
            change((x) => ({ ...x, tasks: [...x.tasks.slice(0, removed.at), removed.task, ...x.tasks.slice(removed.at)] }));
            setRemoved(null);
          }}>Undo</button></p>
        )}
      </div>
      <footer>
        <p>Your list stays on this computer. No account, no tracking. Made by <a href="https://github.com/sps-exe/Prime-it" target="_blank" rel="noreferrer">Shaurya Pratap Singh</a>.</p>
      </footer>
    </>
  );
}

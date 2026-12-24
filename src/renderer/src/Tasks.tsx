import { useState } from 'react';
import { Pot } from './Scene.tsx';
import { addTask, doFirst, editTask, finish, formatMinutes, MAX_GUESS, MAX_TITLE, moveTask, removeTask, splitTask, start, type State, type Task } from './day.ts';
import { askGemini, getKey, readParts, setKey } from './gemini.ts';
import { change, newId } from './store.ts';

const GUESSES = [10, 15, 20, 30, 45, 60, 90, 120, 180];

/** `focus`: keep typing after the first task. Not on phones, where the keyboard would cover the question. */
export function AddTask({ first, focus }: { first?: boolean; focus?: boolean }) {
  const [title, setTitle] = useState('');
  const [guess, setGuess] = useState(30);
  return (
    <form className="add" onSubmit={(e) => {
      e.preventDefault();
      if (!title.trim()) return;
      change((s) => addTask(s, newId(), title, guess));
      setTitle('');
    }}>
      <label className="grow">
        <span>{first ? 'What do you want to get done today?' : 'Add another task'}</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX_TITLE} autoFocus={focus && matchMedia('(pointer: fine)').matches} placeholder={first ? 'Finish the lab report' : ''} />
      </label>
      <label>
        <span>Your guess</span>
        <select value={guess} onChange={(e) => setGuess(Number(e.target.value))}>
          {GUESSES.map((g) => <option key={g} value={g}>{formatMinutes(g)}</option>)}
        </select>
      </label>
      <button className={first ? 'main' : ''}>Add</button>
    </form>
  );
}

function Split({ task, close }: { task: Task; close: () => void }) {
  const [text, setText] = useState('');
  const [key, writeKey] = useState(getKey);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const parts = readParts(text);
  const ask = async () => {
    setKey(key);
    setBusy(true);
    setNote('Asking Gemini…');
    try {
      setText(await askGemini(task.title, task.goal, key.trim()));
      setNote('Read these first and change what is wrong.');
    } catch (error) {
      setNote((error as Error).message);
    }
    setBusy(false);
  };
  return (
    <div className="split">
      <label>
        <span>One step per line, then its minutes</span>
        <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Find three sources, 20\nWrite the outline, 15'} />
      </label>
      {parts.length > 0 && <p>{parts.map((p) => `${p.title}: ${formatMinutes(p.guess)}`).join('. ')}.</p>}
      <div className="row">
        <button className="main" disabled={!parts.length} onClick={() => {
          change((s) => splitTask(s, task.id, parts.map((p) => ({ ...p, id: newId() }))));
          close();
        }}>{parts.length ? `Make ${parts.length} smaller ${parts.length === 1 ? 'pot' : 'pots'}` : 'Make smaller pots'}</button>
      </div>
      <details>
        <summary>Let Gemini suggest the steps</summary>
        <p>Needs your own key from <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a>. The key stays in this browser. Only this task&rsquo;s title and minutes are sent to Google.</p>
        <div className="row">
          <label className="grow"><span>Gemini key</span><input type="password" autoComplete="off" value={key} onChange={(e) => writeKey(e.target.value)} /></label>
          <button disabled={busy || !key.trim()} onClick={ask}>Suggest steps</button>
        </div>
      </details>
      <p role="status">{note}</p>
    </div>
  );
}

export function TaskRow({ task, s, onRemove }: { task: Task; s: State; onRemove: (t: Task) => void }) {
  const [open, setOpen] = useState(false);
  const [splitting, setSplitting] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [guess, setGuess] = useState(String(task.guess));
  const running = s.run?.taskId === task.id;
  const today = task.where === 'today';
  const done = task.where === 'done';
  const worked = Math.floor(task.spent / 60);
  const isFirst = s.tasks.find((t) => t.where === 'today')?.id === task.id;
  return (
    <li className={running ? 'task running' : 'task'}>
      <div className="task-line">
        <Pot minutes={task.goal} full={done ? 1 : task.spent / (task.goal * 60)} lid={done} />
        <div className="task-words">
          <b>{task.title}</b>
          <span>
            {done
              ? `Guess ${formatMinutes(task.guess)}, ${task.spent >= 60 ? `took ${formatMinutes(task.spent / 60)}` : 'not timed'}`
              : `${formatMinutes(task.goal)}${worked ? `, ${formatMinutes(worked)} done` : ''}`}
          </span>
        </div>
        <div className="row">
          {done && <button onClick={() => change((x) => moveTask(x, task.id, 'today'))}>Not done yet</button>}
          {today && !running && <button onClick={() => change((x, now) => start(x, task.id, now))} aria-label={`Start ${task.title}`}>Start</button>}
          {today && <button onClick={() => change((x, now) => finish(x, task.id, now))} aria-label={`Done: ${task.title}`}>Done</button>}
          {task.where === 'later' && <button onClick={() => change((x) => moveTask(x, task.id, 'today'))} aria-label={`Do ${task.title} today`}>Do it today</button>}
          {!done && <button aria-expanded={open} aria-label={`Change ${task.title}`} onClick={() => { setOpen(!open); setTitle(task.title); setGuess(String(task.guess)); }}>Change</button>}
        </div>
      </div>
      {open && !done && (
        <div className="task-more">
          <form className="add" onSubmit={(e) => { e.preventDefault(); change((x) => editTask(x, task.id, title, Number(guess) || task.guess)); setOpen(false); }}>
            <label className="grow"><span>Task</span><input value={title} maxLength={MAX_TITLE} onChange={(e) => setTitle(e.target.value)} /></label>
            <label><span>Guess in minutes</span><input type="number" min={1} max={MAX_GUESS} value={guess} onChange={(e) => setGuess(e.target.value)} /></label>
            <button>Save</button>
          </form>
          <div className="row">
            {today && !isFirst && <button onClick={() => { change((x) => doFirst(x, task.id)); setOpen(false); }}>Do this first</button>}
            {today && <button onClick={() => change((x) => moveTask(x, task.id, 'later'))}>Move to later</button>}
            {!running && <button aria-expanded={splitting} onClick={() => setSplitting(!splitting)}>Split into steps</button>}
            <button onClick={() => { onRemove(task); change((x) => removeTask(x, task.id)); }}>Remove</button>
          </div>
          {splitting && !running && <Split task={task} close={() => setOpen(false)} />}
        </div>
      )}
    </li>
  );
}

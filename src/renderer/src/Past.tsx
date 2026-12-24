import { useRef, useState } from 'react';
import { dayDate, formatMinutes, lastDays, readState, trackRecord, type State } from './day.ts';
import { getKey, setKey } from './gemini.ts';
import { change, dropDamaged, eraseAll, saveFile } from './store.ts';

/** For headings: their font has no wide no-break space, so the words are held together in another way. */
export function Amount({ minutes }: { minutes: number }) {
  return <span className="together">{formatMinutes(minutes).replaceAll('\u00a0', ' ')}</span>;
}

export function Past({ s }: { s: State }) {
  const days = lastDays(s, 7);
  const tallest = Math.max(60, ...days.map((d) => Math.max(d.room ?? 0, d.minutes)));
  const size = (minutes: number) => ({ '--size': `${(minutes / tallest) * 100}%` }) as React.CSSProperties;
  const record = trackRecord(s);
  const longest = Math.max(1, ...(record?.tasks ?? []).map((t) => Math.max(t.guess, t.spent / 60)));
  const total = days.reduce((sum, d) => sum + d.minutes, 0);
  return (
    <div className="page">
      <h1>{total ? <><Amount minutes={total} /> of real work in 7 days</> : 'No timed work yet'}</h1>
      <p>{total ? 'Each tank is a day. The outline is the time you said you had, the water is the time you worked.' : 'Start the timer on a task and its minutes show up here.'}</p>
      <ol className="tanks">
        {days.map((d) => (
          <li key={d.day}>
            <div className="tank-space">
              {d.room && <div className="tank" style={size(d.room)} />}
              <div className="tank-water" style={size(d.minutes)} />
            </div>
            <b>{d.day === s.day ? 'Today' : dayDate(d.day).toLocaleDateString([], { weekday: 'short', day: 'numeric' })}</b>
            <span>{d.minutes || d.room ? `${formatMinutes(d.minutes)}${d.room ? ` of ${formatMinutes(d.room)}` : ''}` : 'Nothing'}</span>
            {(d.finished > 0 || d.left > 0) && <span>{d.finished} done, {d.left} left</span>}
          </li>
        ))}
      </ol>

      <h2>How good are your guesses?</h2>
      {record ? (
        <>
          <p>
            Your last {record.tasks.length} timed tasks: you guessed {record.guessed} minutes, they took {record.took}.
            {' '}{Math.abs(record.took / record.guessed - record.times) < 0.06
              ? <>{record.took} ÷ {record.guessed} is about <b>{record.times}</b>.</>
              : <>{record.took} ÷ {record.guessed} is {(record.took / record.guessed).toFixed(1)}. That is extreme, so Prime-it uses <b>{record.times}</b>.</>} So today a guess of 30 minutes counts as <b>{Math.ceil(30 * record.times - 1e-9)} minutes</b>.
          </p>
          <ul className="guesses">
            {record.tasks.map((t) => (
              <li key={t.id}>
                <b>{t.title}</b>
                <span className="bar guess" style={{ width: `${(t.guess / longest) * 100}%` }} /><span>guess {formatMinutes(t.guess)}</span>
                <span className="bar took" style={{ width: `${(t.spent / 60 / longest) * 100}%` }} /><span>took {formatMinutes(t.spent / 60)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : <p>After three timed and finished tasks, Prime-it compares your guesses with the real time and corrects the plan with it.</p>}

      <YourData s={s} />
    </div>
  );
}

function YourData({ s }: { s: State }) {
  const file = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const [sure, setSure] = useState(false);
  const [before, setBefore] = useState<State | null>(null); // the list a backup replaced
  const [hasKey, setHasKey] = useState(() => !!getKey());

  const download = () => {
    const name = `prime-it-${s.day}.json`;
    saveFile(name, JSON.stringify(s, null, 1));
    setNote(`Your backup is the file ${name}.`);
  };
  const upload = async (chosen?: File) => {
    if (!chosen) return;
    let read: State | null = null;
    try { read = readState(JSON.parse(await chosen.text()), Date.now()); } catch { /* not JSON */ }
    if (!read) return setNote('That is not a Prime-it backup. Nothing was changed.');
    const loaded = { ...read, run: null, rest: null, gap: null };
    change((x) => { setBefore({ ...x, run: null, rest: null, gap: null }); return loaded; });
    setNote(`Loaded ${loaded.tasks.length} ${loaded.tasks.length === 1 ? 'task' : 'tasks'} from the backup.`);
  };

  return (
    <>
      <h2>Your data</h2>
      <p>It is kept only on this computer. Clearing the browser&rsquo;s data deletes it, so save a backup now and then. Loading a backup replaces the list you have now.</p>
      <div className="row">
        <button onClick={download}>Save a backup</button>
        <button onClick={() => file.current!.click()}>Load a backup</button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
        {before && <button onClick={() => { change(() => before); setBefore(null); setNote('Your old list is back.'); }}>Undo the load</button>}
        {hasKey && <button onClick={() => { setKey(''); setHasKey(false); setNote('The Gemini key is gone from this browser.'); }}>Forget my Gemini key</button>}
        {sure
          ? <><button className="main" onClick={() => { eraseAll(); dropDamaged(); setKey(''); setHasKey(false); setBefore(null); setSure(false); setNote('Everything was erased.'); }}>Yes, erase it all</button><button onClick={() => setSure(false)}>Keep it</button></>
          : <button onClick={() => setSure(true)}>Erase everything</button>}
      </div>
      <p role="status">{note}</p>
    </>
  );
}

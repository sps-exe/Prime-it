import { useId } from 'react';
import { doneOn, formatMinutes, planDay, type Plan, type State, type Task } from './day.ts';

/** A clay pot cut open, so you can see how much of the task is done. */
export function Pot({ minutes, full, dry, lid }: { minutes: number; full: number; dry?: boolean; lid?: boolean }) {
  const clip = useId();
  const size = Math.min(124, 50 + Math.sqrt(minutes) * 7);
  const level = Math.min(1, Math.max(0, full));
  return (
    <svg className={dry ? 'pot dry' : 'pot'} viewBox="0 0 120 120" style={{ '--size': `${size}px` } as React.CSSProperties} aria-hidden="true">
      <path className="clay" d="M42 20C42 30 36 34 28 40C10 52 3 66 3 80C3 105 28 118 60 118C92 118 117 105 117 80C117 66 110 52 92 40C84 34 78 30 78 20Z" />
      <clipPath id={clip}><path d="M48 46C28 52 14 64 14 80C14 99 36 109 60 109C84 109 106 99 106 80C106 64 92 52 72 46Z" /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect className="inside" width="120" height="120" />
        <g className="level" style={{ transform: `translateY(${110 - 62 * level}px)` }}>
          {level > 0 && <path className="water" d="M-10 0Q5 -5 20 0T50 0T80 0T110 0T140 0V120H-10Z" />}
        </g>
      </g>
      <path className="opening" d="M48 46C28 52 14 64 14 80C14 99 36 109 60 109C84 109 106 99 106 80C106 64 92 52 72 46Z" />
      {!dry && [36, 48, 60, 72, 84].map((x) => <circle key={x} className="dot" cx={x} cy={37 - (Math.abs(60 - x) < 20 ? 3 : 0)} r="2.4" />)}
      <rect className="clay" x="33" y="8" width="54" height="13" rx="6" />
      {lid && <path className="lid" d="M29 9C40 -1 80 -1 91 9Z" />}
    </svg>
  );
}

function Pump({ pouring }: { pouring: boolean }) {
  return (
    <svg className={pouring ? 'pump pouring' : 'pump'} viewBox="0 0 200 290" aria-hidden="true">
      {pouring && <path className="stream" d="M168 168V262" />}
      <g className="handle">
        <path className="iron" d="M112 58L98 72L-34 38L-31 27L66 52Z" />
        <circle className="grip" cx="-31" cy="32" r="9" />
      </g>
      <path className="spout-edge" d="M80 140H146Q168 140 168 160V170" />
      <path className="spout" d="M80 140H146Q168 140 168 160V167" />
      <rect className="iron" x="50" y="112" width="38" height="166" />
      <rect className="iron" x="44" y="150" width="50" height="10" />
      <path className="iron" d="M38 76H100L94 118H44Z" />
      <rect className="iron" x="32" y="66" width="74" height="12" />
      <circle className="bolt" cx="69" cy="97" r="8" />
      <rect className="iron" x="26" y="274" width="86" height="16" />
      <path className="shine" d="M58 166V268" />
    </svg>
  );
}

const level = (t: Task) => t.spent / (t.goal * 60);

export function Scene({ s, example }: { s: State; example?: boolean }) {
  const plan = planDay(s);
  const done = doneOn(s, s.day);
  const pouring = !!s.run;
  return (
    <div className="scene">
      <div className="yard">
        <Pump pouring={pouring} />
        <ol className="pots" tabIndex={0} aria-label={example ? 'An example of a planned day' : 'Today as pots of water'}>
          {plan.items.map(({ task, gets, need }) => (
            <li key={task.id}>
              <Pot minutes={task.goal} full={level(task)} dry={need > 0 && !gets && !task.spent} />
              <span className="tag"><b>{task.title}</b> {formatMinutes(task.goal)}{gets < need ? <em> {gets ? 'only part fits' : 'does not fit'}</em> : ''}</span>
            </li>
          ))}
          {done.map((task) => (
            <li key={task.id}>
              <Pot minutes={task.goal} full={1} lid />
              <span className="tag"><b>{task.title}</b> done</span>
            </li>
          ))}
          {!plan.items.length && !done.length && <li className="nothing"><span className="tag">No pots yet</span></li>}
        </ol>
      </div>
    </div>
  );
}

/** The water under the ground: the hours left today, with each task laid along it. */
export function Hours({ plan, children }: { plan: Plan; children?: React.ReactNode }) {
  const room = plan.room ?? 0;
  const counted = plan.times === 1 ? '' : `, because your tasks take ${plan.times} times your guess`;
  const scale = Math.max(room, plan.total, 1);
  return (
    <div className="hours">
      <div className="hours-words">
        <p><b>{formatMinutes(room)}</b> of water: the time you have left today</p>
        {children}
      </div>
      <div className="ground">
        <div className="reserve" style={{ width: `${(room / scale) * 100}%` }} />
        <ol>
          {plan.items.filter((i) => i.need > 0).map(({ task, need, gets }) => (
            <li key={task.id} className={gets < need ? 'short' : ''} style={{ width: `${(need / scale) * 100}%` }} title={`${task.title}: ${formatMinutes(need)}`}>
              <span>{task.title}</span>
            </li>
          ))}
        </ol>
      </div>
      {plan.items.length > 0 && (
        <p className="hours-sum">
          {plan.over > 0
            ? <>Your pots need {formatMinutes(plan.total)}{counted}. The last <b>{formatMinutes(plan.over)}</b> {plan.over === 1 ? 'has' : 'have'} no water.</>
            : <>Your pots need {formatMinutes(plan.total)}{counted}. {room - plan.total > 0 ? <><b>{formatMinutes(room - plan.total)}</b> to spare.</> : 'It fits exactly.'}</>}
        </p>
      )}
    </div>
  );
}

import { create } from 'zustand';
import { emptyState, fromVersion1, readState, tick, type State } from './day.ts';

const KEY = 'prime-it';
const DAMAGED = `${KEY}-unreadable`;

interface Desktop {
  setSmall(small: boolean): Promise<void>;
  oldData(): Promise<unknown>;
}
export const desktop = (window as unknown as { desktop?: Desktop }).desktop;

let lastText: string | null = null; // what we last read or wrote
let lastState = emptyState(Date.now());
let storageWorks = true;

/** The newest state, also when another tab changed it. */
function latest(): State {
  if (!storageWorks) return lastState;
  let text: string | null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    storageWorks = false;
    return lastState;
  }
  if (text === lastText) return lastState;
  lastText = text;
  lastState = emptyState(Date.now());
  if (text) {
    try {
      const read = readState(JSON.parse(text), Date.now());
      if (!read) throw new Error('not our data');
      lastState = read;
    } catch {
      // Keep the unreadable copy instead of writing over it.
      try {
        localStorage.setItem(DAMAGED, text);
        localStorage.removeItem(KEY);
        lastText = null;
      } catch { /* storage is full */ }
    }
  }
  return lastState;
}

function save(s: State) {
  if (s === lastState) return;
  lastState = s;
  const text = JSON.stringify(s);
  try {
    localStorage.setItem(KEY, text);
    storageWorks = true;
    lastText = text;
  } catch {
    storageWorks = false;
  }
}

export const useDay = create<{ s: State; saved: boolean }>(() => ({ s: latest(), saved: true }));

let wall = Date.now();
let watch = performance.now();

/** Brings the timer up to date, applies one change and saves. Every change in the app goes through here. */
export function change(fn: (s: State, now: number) => State = (s) => s) {
  const now = Date.now();
  const sinceTick = performance.now() - watch;
  const clockMoved = Math.abs(now - wall - sinceTick) > 2000;
  wall = now;
  watch += sinceTick;
  const before = latest();
  const ticked = tick(before, now, clockMoved ? sinceTick : undefined);
  if ((before.run && !ticked.run && !ticked.gap) || (before.rest && !ticked.rest)) ring();
  save(fn(ticked, now));
  useDay.setState({ s: lastState, saved: storageWorks });
}

export const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

/** Clears everything here and in other open tabs. */
export const eraseAll = () => change((_, now) => emptyState(now));

/** A saved list that could not be read. It is kept until you say it can go. */
export function getDamaged(): string | null {
  try { return localStorage.getItem(DAMAGED); } catch { return null; }
}
export function dropDamaged() {
  try { localStorage.removeItem(DAMAGED); } catch { /* storage is blocked, so nothing was kept */ }
}

export function saveFile(name: string, text: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

let audio: AudioContext | undefined;
/** Browsers only allow sound after a click. Any click will do, so the bell also works after a reload. */
function allowSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch { /* no sound on this device */ }
}
function ring() {
  if (!audio) return;
  [660, 880].forEach((pitch, i) => {
    const at = audio!.currentTime + i * 0.25;
    const tone = audio!.createOscillator();
    const volume = audio!.createGain();
    tone.frequency.value = pitch;
    volume.gain.setValueAtTime(0.2, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.8);
    tone.connect(volume).connect(audio!.destination);
    tone.start(at);
    tone.stop(at + 0.8);
  });
}

change();
addEventListener('click', allowSound, true);
void desktop?.setSmall(false); // after a reload in the small window
setInterval(() => change(), 1000);
addEventListener('storage', () => change());
document.addEventListener('visibilitychange', () => change());

// The first start of version 2 on the desktop brings over what version 1 saved.
if (desktop && !lastText) {
  void desktop.oldData().then((old) => {
    const brought = fromVersion1(old, Date.now());
    if (brought) change((s) => (s.tasks.length ? s : brought));
  });
}

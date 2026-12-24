import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CASES, runCase } from '../src/renderer/src/timers.ts';

const minutes = (secs: number) => Math.round(secs / 60);

test('the timer is right in every case on the page, the two usual timers are not', () => {
  const seen = Object.fromEntries(CASES.map((c) => {
    const r = runCase(c);
    assert.ok(Math.abs(r.ours - c.worked * 60) <= 6, `${c.id}: ${r.ours}`);
    return [c.id, [minutes(r.counted), minutes(r.clock)]];
  }));
  assert.deepEqual(seen, { sleep: [15, 55], hidden: [5, 20], clock: [12, 72], reload: [5, 5] });
  assert.equal(runCase(CASES[0]).asked, 40 * 60);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askGemini, readParts } from '../src/renderer/src/gemini.ts';

test('steps are read however they are written', () => {
  assert.deepEqual(readParts('Write outline, 20\n\n- Find 3 sources 15 min\n2. Draft: 60 minutes\n20 push ups\nRead it aloud\nFix typos (10 min)'), [
    { title: 'Write outline', guess: 20 }, { title: 'Find 3 sources', guess: 15 }, { title: 'Draft', guess: 60 }, { title: '20 push ups', guess: 25 },
    { title: 'Read it aloud', guess: 25 }, { title: 'Fix typos', guess: 10 },
  ]);
  assert.deepEqual(readParts('Read chapter 4\nSolve pages 12-14\nRead chapter 5, 40\nCall at 10:30 - 5\nRevise (15)'), [
    { title: 'Read chapter 4', guess: 25 }, { title: 'Solve pages 12-14', guess: 25 }, { title: 'Read chapter 5', guess: 40 },
    { title: 'Call at 10:30', guess: 5 }, { title: 'Revise', guess: 15 },
  ], 'a number in the title is not the minutes');
  assert.deepEqual(readParts('   \n'), []);
});

test('Gemini gets the key in a header, and its errors become plain words', async (t) => {
  const answers = [
    new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Outline, 20\nDraft, 40' }] } }] })),
    new Response('{}', { status: 400 }), new Response('{}', { status: 429 }), new Response('{}'),
  ];
  const calls: [string, RequestInit][] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => { calls.push([url, init]); return answers.shift()!; });
  assert.equal(readParts(await askGemini('Essay', 60, 'k')).length, 2);
  assert.ok(!calls[0][0].includes('key='));
  assert.equal((calls[0][1].headers as Record<string, string>)['x-goog-api-key'], 'k');
  await assert.rejects(askGemini('Essay', 60, 'k'), /did not accept this key/);
  await assert.rejects(askGemini('Essay', 60, 'k'), /limit/);
  await assert.rejects(askGemini('Essay', 60, 'k'), /empty answer/);
});

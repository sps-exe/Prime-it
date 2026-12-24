// Optional: asks Google Gemini to split one big task, with a key the visitor brings.

const KEY = 'prime-it-gemini-key';
const MODEL = 'gemini-3.5-flash-lite';

export function getKey(): string {
  try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; }
}
export function setKey(key: string) {
  try {
    if (key.trim()) localStorage.setItem(KEY, key.trim());
    else localStorage.removeItem(KEY);
  } catch { /* storage is blocked, the key is asked again next time */ }
}

export interface Part { title: string; guess: number }

/** Reads "Write outline, 20" lines, typed by a person or by Gemini. */
export function readParts(text: string): Part[] {
  return text.split('\n').flatMap((line) => {
    const found = line.trim().replace(/^(?:[-*]|\d+[.)])\s+/, '').match(/^(.*?)(?:[\s,:(-]+(\d{1,3})\s*(?:m|min|mins|minutes)?\.?\)?)?$/iu);
    const title = found?.[1].trim();
    return title ? [{ title, guess: Number(found![2]) || 25 }] : [];
  }).slice(0, 8);
}

export async function askGemini(title: string, minutes: number, key: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Split this task into 2 to 5 steps that can each be started without more planning. The whole task should take about ${minutes} minutes. Answer with one step per line, as "step, minutes", and nothing else.\n\nTask: ${title}` }] }],
      }),
    });
  } catch {
    throw new Error('Gemini did not answer. Check your internet, or write the steps yourself.');
  }
  if (response.status === 429) throw new Error('Your key has reached its limit for now. Try later, or write the steps yourself.');
  if ([400, 401, 403].includes(response.status)) throw new Error('Gemini did not accept this key.');
  if (!response.ok) throw new Error(`Gemini answered with an error (${response.status}). You can write the steps yourself.`);
  const data = await response.json();
  const text: string = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
  if (!readParts(text).length) throw new Error('Gemini sent an empty answer. Try once more, or write the steps yourself.');
  return text.trim();
}

// Opens the real desktop app (after `npm run build:app` with no VITE_* set) and walks the main path.
import { _electron } from 'playwright-core';
import assert from 'node:assert/strict';

const app = await _electron.launch({ args: ['.', `--user-data-dir=${process.env.RUNNER_TEMP ?? '.smoke'}/profile`, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])] });
const size = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getContentBounds());
const wait = () => new Promise((r) => setTimeout(r, 1200));
try {
    const page = await app.firstWindow();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const click = (name) => page.getByRole('button', { name, exact: true }).first().click();

    await click('Let’s go');
    await page.getByPlaceholder('What do you want to do today?').fill('Smoke test task');
    await click('Add');
    await click('Start: Smoke test task');
    await wait();
    assert.ok((await size()).width <= 400, 'side panel');
    await click('Tiny window');
    await wait();
    assert.ok((await size()).height <= 220, 'tiny window');
    await click('Bigger');
    await click('Done');
    await page.getByText('Well done!').waitFor();
    await click('All done');
    await click('Home');
    await wait();
    assert.ok((await size()).width >= 800, 'full window again');
    assert.deepEqual(errors, []);
    console.log('Desktop smoke test passed');
} finally {
    await app.close();
}

// The hero timer: set minutes, press Start, watch the red shrink. One minute passes each second.
(() => {
    const $ = (id) => document.getElementById(id);
    const disc = $('disc'), range = $('minutes'), clock = $('clock'), task = $('task'), start = $('start'), done = $('done'), say = $('say');
    let left = +range.value * 60, tick = null, last = 0;
    const draw = (green) => {
        disc.style.setProperty('--turn', `${left / 10}deg`);
        disc.style.setProperty('--fill', green ? 'var(--leaf)' : 'var(--tomato)');
        clock.textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    };
    const stop = () => { clearInterval(tick); tick = null; start.textContent = 'Start'; };
    const name = () => task.value.trim() || 'your one thing';
    const set = (mins) => { stop(); range.value = mins; left = +range.value * 60; done.disabled = true; say.textContent = 'This preview runs fast: one minute passes each second.'; draw(); };
    start.onclick = () => {
        if (tick) { stop(); say.textContent = 'Paused.'; return; }
        if (left <= 0) left = +range.value * 60;
        last = performance.now();
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        tick = setInterval(() => {
            const now = performance.now();
            left = Math.max(0, left - (now - last) * 0.06);
            last = now;
            draw();
            if (!left) { stop(); say.textContent = `Time is up for ${name()}. Press Done.`; }
        }, still ? 1000 : 50);
        start.textContent = 'Pause';
        done.disabled = false;
        say.textContent = `Now: ${name()}. Only that.`;
    };
    done.onclick = () => { stop(); say.textContent = `Done: ${name()}. In the app this earns points and keeps your streak.`; left = 3600; draw(true); left = 0; done.disabled = true; };
    range.oninput = () => set(range.value);
    // Turn the disc by hand, like a kitchen timer.
    const turn = (e) => {
        const box = disc.getBoundingClientRect();
        const angle = Math.atan2(e.clientX - box.left - box.width / 2, box.top + box.height / 2 - e.clientY);
        set(Math.round(((angle * 180) / Math.PI + 360) % 360 / 6) || 60);
    };
    disc.onpointerdown = (e) => { disc.setPointerCapture(e.pointerId); turn(e); };
    disc.onpointermove = (e) => { if (disc.hasPointerCapture(e.pointerId)) turn(e); };
    draw();
})();

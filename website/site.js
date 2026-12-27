// Small, smooth motion with no libraries: a tilting app window, a story that changes picture, and a timer to try.
(() => {
    const $ = (s) => document.querySelector(s);
    const $$ = (s) => [...document.querySelectorAll(s)];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.documentElement.classList.add('js');

    /* ---------- scroll: the window lies back and stands up; the logo timer fills ---------- */
    const frame = $('#window'), logo = $('#progress');
    let shown = calm ? 1 : 0, running = false;
    const ease = () => {
        const want = calm ? 1 : Math.min(1, scrollY / (innerHeight * .65));
        shown += (want - shown) * .12;
        if (Math.abs(want - shown) < .001) shown = want;
        frame.style.setProperty('--tilt', `${(1 - shown) * 16}deg`);
        frame.style.setProperty('--grow', .94 + shown * .06);
        logo.style.setProperty('--read', `${360 * scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)}deg`);
        running = shown !== want;
        if (running) requestAnimationFrame(ease);
    };
    const wake = () => { if (!running) { running = true; requestAnimationFrame(ease); } };
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', wake);
    wake();

    /* ---------- the story: the picture follows the step in the middle of the screen ---------- */
    const steps = $$('.step'), screens = $$('.screen img');
    const story = new IntersectionObserver((seen) => seen.filter((e) => e.isIntersecting).forEach((e) => {
        const n = steps.indexOf(e.target);
        steps.forEach((s, i) => s.classList.toggle('on', i === n));
        screens.forEach((s, i) => s.classList.toggle('on', i === n));
    }), { rootMargin: '-50% 0px -50% 0px' });
    steps.forEach((s) => story.observe(s));

    /* ---------- the work-day grid and soft entrances ---------- */
    const greens = ['#e3ebe9', '#a9d5bd', '#5fb187', '#2f8f63'];
    $('#squares').append(...Array.from({ length: 182 }, (_, i) => {
        const s = document.createElement('i');
        s.style.setProperty('--c', greens[(i * 7 + Math.floor(i / 9)) % 4]);
        s.style.transitionDelay = `${(i % 26) * 30}ms`;
        return s;
    }));
    const reveal = new IntersectionObserver((seen) => seen.filter((e) => e.isIntersecting).forEach((e) => {
        e.target.classList.add('shown');
        reveal.unobserve(e.target);
    }), { rootMargin: '0px 0px -10% 0px' });
    $$('.reveal').forEach((el) => reveal.observe(el));

    /* ---------- the timer: one minute passes each second ---------- */
    const disc = $('#disc'), range = $('#minutes'), clock = $('#clock'), task = $('#task'), start = $('#start'), done = $('#done'), say = $('#say');
    let left = range.value * 60, tick = null, last = 0;
    const name = () => task.value.trim() || 'your one thing';
    const draw = (finished) => {
        disc.style.setProperty('--turn', finished ? '360deg' : `${left / 10}deg`);
        disc.style.setProperty('--fill', finished ? 'var(--leaf)' : 'var(--tomato)');
        clock.textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    };
    const stop = () => { clearInterval(tick); tick = null; start.textContent = 'Start'; };
    const set = (mins) => { stop(); range.value = mins; left = range.value * 60; done.disabled = true; say.textContent = 'Ready when you are.'; draw(); };
    $('#one').onsubmit = (e) => {
        e.preventDefault();
        if (tick) { stop(); say.textContent = 'Paused.'; return; }
        if (left <= 0) left = range.value * 60;
        last = performance.now();
        tick = setInterval(() => {
            const now = performance.now();
            left = Math.max(0, left - (now - last) * .06);
            last = now;
            draw();
            if (!left) { stop(); say.textContent = `Time is up for ${name()}. Press Done.`; }
        }, calm ? 1000 : 50);
        start.textContent = 'Pause';
        done.disabled = false;
        say.textContent = `Now: ${name()}. Only that.`;
    };
    done.onclick = () => { stop(); left = 0; draw(true); done.disabled = true; say.textContent = `Done: ${name()}. In the app this earns points and keeps your streak.`; };
    range.oninput = () => set(range.value);
    // Turn the disc by hand, like a kitchen timer.
    const turn = (e) => {
        const box = disc.getBoundingClientRect();
        const angle = Math.atan2(e.clientX - box.left - box.width / 2, box.top + box.height / 2 - e.clientY);
        const to = Math.round(((angle * 180) / Math.PI + 360) % 360 / 6) || 60, from = +range.value;
        // It stops at the top: dragging past it must not jump between 1 and 60.
        set(e.type === 'pointermove' && Math.abs(to - from) > 30 ? (from > 30 ? 60 : 1) : to);
    };
    disc.onpointerdown = (e) => { disc.setPointerCapture(e.pointerId); turn(e); };
    disc.onpointermove = (e) => { if (disc.hasPointerCapture(e.pointerId)) turn(e); };
    draw();
})();

// The page is built round one kitchen timer. GSAP (local, in vendor/) drives the scroll animations.
(() => {
    const $ = (s) => document.querySelector(s);
    const $$ = (s) => [...document.querySelectorAll(s)];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const moving = !calm && window.gsap && window.ScrollTrigger;
    if (moving) { gsap.registerPlugin(ScrollTrigger); document.documentElement.classList.add('motion'); }

    /* ---------- the dial ---------- */
    const dial = $('#dial'), wedge = $('#wedge'), knob = $('#knob'), clock = $('#clock'), task = $('#task'), start = $('#start'), done = $('#done'), say = $('#say');
    const svg = (tag, attrs) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };
    const at = (deg, r) => [r * Math.sin(deg * Math.PI / 180), -r * Math.cos(deg * Math.PI / 180)];
    for (let i = 0; i < 60; i++) {
        const five = i % 5 === 0, [x1, y1] = at(i * 6, 172), [x2, y2] = at(i * 6, five ? 154 : 163);
        $('#ticks').append(svg('line', { x1, y1, x2, y2, class: five ? 'big' : '' }));
        if (five) { const [x, y] = at(i * 6, 134); const t = svg('text', { x, y }); t.textContent = i; $('#ticks').append(t); }
    }
    let minutes = 25, left = 25 * 60, frame = 0, last = 0;
    const draw = (mins) => {
        const deg = Math.min(359.99, Math.max(0, mins * 6)), [x, y] = at(deg, 112);
        wedge.setAttribute('d', deg ? `M0 0V-112A112 112 0 ${deg > 180 ? 1 : 0} 1 ${x} ${y}Z` : '');
        knob.setAttribute('transform', `rotate(${deg})`);
        const secs = Math.ceil(mins * 60);
        clock.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    };
    const name = () => task.value.trim() || 'your one thing';
    const stop = () => { cancelAnimationFrame(frame); frame = 0; start.textContent = 'Start'; };
    // The dial glides to a new setting instead of snapping.
    const hand = { m: 0 };
    const glide = (to, how) => {
        if (moving) gsap.to(hand, { m: to, duration: .45, ease: 'power3.out', overwrite: true, ...how, onUpdate: () => draw(hand.m) });
        else { hand.m = to; draw(to); }
    };
    const set = (mins, how) => {
        stop(); minutes = mins; left = mins * 60; done.disabled = true; dial.classList.remove('finished');
        dial.setAttribute('aria-valuenow', mins);
        say.textContent = 'Turn the dial, then press Start. One minute passes each second here.';
        glide(mins, how);
    };
    const run = (now) => {
        left = Math.max(0, left - (now - last) * .06); last = now;
        hand.m = left / 60; draw(hand.m);
        if (!left) { stop(); say.textContent = `Time is up for ${name()}. Press Done.`; return; }
        frame = requestAnimationFrame(run);
    };
    $('#one').onsubmit = (e) => {
        e.preventDefault();
        if (frame) { stop(); say.textContent = 'Paused.'; return; }
        dial.classList.remove('finished');
        if (left <= 0) left = minutes * 60;
        if (moving) { gsap.killTweensOf(hand); gsap.fromTo(dial, { scale: .94 }, { scale: 1, duration: .8, ease: 'elastic.out(1, .4)', transformOrigin: '50% 50%' }); }
        last = performance.now(); frame = requestAnimationFrame(run);
        start.textContent = 'Pause'; done.disabled = false;
        say.textContent = `Now: ${name()}. Only that.`;
    };
    const burst = () => {
        if (!moving) return;
        const b = dial.getBoundingClientRect();
        for (let i = 0; i < 60; i++) {
            const bit = document.createElement('i');
            bit.className = 'bit'; bit.style.background = ['#ffbe3d', '#c3ead8', '#fff3da', '#07393f'][i % 4];
            document.body.append(bit);
            const a = i / 60 * Math.PI * 2, far = b.width * (.45 + Math.random() * .35);
            gsap.fromTo(bit, { x: b.left + b.width / 2, y: b.top + b.height / 2, scale: 1 },
                { x: `+=${Math.cos(a) * far}`, y: `+=${Math.sin(a) * far}`, rotation: gsap.utils.random(-360, 360), scale: 0, duration: gsap.utils.random(.9, 1.5), ease: 'power3.out', onComplete: () => bit.remove() });
        }
    };
    done.onclick = () => { stop(); left = 0; done.disabled = true; dial.classList.add('finished'); clock.textContent = 'Done!'; say.textContent = `${name()[0].toUpperCase()}${name().slice(1)} is finished. In the app this earns points and keeps your streak.`; burst(); };
    const turn = (e) => {
        const b = dial.getBoundingClientRect();
        const deg = (Math.atan2(e.clientX - b.left - b.width / 2, b.top + b.height / 2 - e.clientY) * 180 / Math.PI + 360) % 360;
        let to = Math.round(deg / 6) || 60;
        // A kitchen timer stops at the top: dragging past it must not jump between 1 and 60.
        if (e.type === 'pointermove' && Math.abs(to - minutes) > 30) to = minutes > 30 ? 60 : 1;
        set(to, { duration: .18 });
    };
    dial.addEventListener('pointerdown', (e) => { dial.setPointerCapture(e.pointerId); turn(e); });
    dial.addEventListener('pointermove', (e) => { if (dial.hasPointerCapture(e.pointerId)) turn(e); });
    dial.addEventListener('keydown', (e) => {
        const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
        if (step) { e.preventDefault(); set(Math.min(60, Math.max(1, minutes + step))); }
    });
    set(25, { duration: 1.8, delay: .5, ease: 'back.out(1.2)' });

    /* ---------- the coach ---------- */
    const answers = [
        $('#bot').textContent,
        'Math homework in four small steps:\n1. Open the book and find the page\n2. Do the two easiest questions first\n3. Do the rest, one at a time\n4. Check your answers',
        'You have worked 4 days in a row.\nSet 5 minutes and do just one question.\nStarting is the hard part.',
    ];
    let typing = 0;
    const ask = (i) => {
        clearInterval(typing); clearTimeout(typing);
        $$('.ask').forEach((b, n) => b.classList.toggle('on', n === i));
        $('#me').textContent = $$('.ask')[i].textContent;
        const bot = $('#bot');
        if (calm) { bot.textContent = answers[i]; return; }
        bot.textContent = ''; bot.classList.add('wait');
        if (moving) gsap.fromTo('#me', { y: 24, scale: .8, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .5, ease: 'back.out(2)' });
        typing = setTimeout(() => {
            bot.classList.remove('wait');
            let n = 0;
            typing = setInterval(() => { n += 2; bot.textContent = answers[i].slice(0, n); if (n >= answers[i].length) clearInterval(typing); }, 24);
        }, 800);
    };
    $$('.ask').forEach((b) => { b.onclick = () => ask(+b.dataset.ask); });

    /* ---------- the streak grid ---------- */
    const greens = ['#e6e2d3', '#c3ead8', '#62b791', '#1f7a57'];
    $('#squares').append(...Array.from({ length: 98 }, (_, i) => { const s = document.createElement('i'); s.style.setProperty('--c', greens[(i * 7 + Math.floor(i / 5)) % 4]); return s; }));

    if (!moving) return;

    /* ---------- entrance ---------- */
    gsap.from('nav', { y: -90, duration: 1, ease: 'power4.out' });
    gsap.from('h1 .mask > span', { yPercent: 110, rotation: 6, duration: 1.1, ease: 'power4.out', stagger: .12, delay: .15 });
    gsap.from('.intro > :not(h1)', { y: 30, opacity: 0, duration: .8, ease: 'power3.out', stagger: .1, delay: .6 });
    gsap.from('#dial', { scale: .5, rotation: -90, opacity: 0, duration: 1.4, ease: 'back.out(1.5)', delay: .2, transformOrigin: '50% 50%' });
    gsap.from('.timer > :not(svg)', { y: 30, opacity: 0, duration: .8, stagger: .1, delay: .9 });
    // Leaving the hero, its two halves part.
    gsap.to('.intro', { yPercent: -16, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.rays', { scale: 1.35, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    /* ---------- three steps: each solid card slides up over the last, carrying its own words and picture ---------- */
    const panels = $$('.panel');
    const story = gsap.timeline({ scrollTrigger: { trigger: '.how', start: 'top top', end: '+=240%', pin: true, scrub: .5, anticipatePin: 1 } });
    panels.slice(1).forEach((p) => {
        story.to({}, { duration: .4 })
            .fromTo(p, { yPercent: 101 }, { yPercent: 0, duration: 1, ease: 'power1.inOut' })
            .to(p.previousElementSibling.querySelector('.wrap'), { scale: .9, y: -60, duration: 1, ease: 'power1.inOut' }, '<');
    });
    story.to({}, { duration: .4 });
    // The section is pinned, so a jump from below would land on the last step: go to its start.
    $$('a[href="#how"]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({ top: story.scrollTrigger.start, behavior: 'smooth' }); }));
    // The first picture arrives as the section scrolls in.
    gsap.fromTo(panels[0].querySelector('.shot'), { y: 160, rotation: -5, scale: .88 }, { y: 0, rotation: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '.how', start: 'top bottom', end: 'top top', scrub: .5 } });

    /* ---------- the rest arrives as you reach it ---------- */
    const onView = (trigger) => ({ trigger, start: 'top 82%', once: true });
    $$('.up').forEach((el) => gsap.from(el, { y: 70, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: onView(el) }));
    ScrollTrigger.create({ ...onView('.chat'), onEnter: () => ask(0) });
    gsap.from('.bars i', { scaleY: 0, duration: 1.2, ease: 'elastic.out(1, .65)', stagger: .09, scrollTrigger: onView('.bars') });
    gsap.from('.squares i', { scale: 0, duration: .5, ease: 'back.out(2.5)', stagger: { amount: 1.1, grid: [7, 14], from: 'start' }, scrollTrigger: onView('.squares') });
    $$('[data-n]').forEach((el) => {
        const v = { n: 0 };
        gsap.to(v, { n: +el.dataset.n, duration: 1.4, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(v.n); }, scrollTrigger: onView('.stats') });
    });
    gsap.from('.free', { y: 120, rotation: -7, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: onView('.plans') });
    gsap.from('.pro', { y: 180, rotation: 7, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: onView('.plans') });
    addEventListener('load', () => ScrollTrigger.refresh());
})();

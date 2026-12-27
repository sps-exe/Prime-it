// The page is one day: scrolling moves the clock from 7 in the morning to 11 at night.
// Libraries are local files in vendor/, so nothing is loaded from the internet.
(() => {
    const $ = (s) => document.querySelector(s);
    const $$ = (s) => [...document.querySelectorAll(s)];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lib = window.gsap && window.ScrollTrigger;
    const moving = !calm && lib;
    if (lib) gsap.registerPlugin(ScrollTrigger, ...[window.Draggable, window.InertiaPlugin].filter(Boolean));

    /* ---------- the sky ---------- */
    const sky = $('#sky'), ctx = sky.getContext('2d');
    // [scroll part, colour at the top, colour at the horizon]
    const SKY = [[0, '#0a3d4a', '#e8743b'], [.18, '#0b5563', '#2f8f8c'], [.4, '#0a5f73', '#1d7f86'], [.62, '#0d4f5c', '#b8622c'], [.8, '#0b3542', '#b23a22'], [1, '#031619', '#0a333b']];
    const mix = (a, b, t) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t)).join(',')})`;
    const stars = Array.from({ length: 90 }, (_, i) => [(i * 137.5) % 100 / 100, (i * 61.8) % 100 / 100, 1 + (i % 3) * .6, i]);
    let w = 0, h = 0, at = 0, shown = 0;
    const size = () => {
        const d = Math.min(devicePixelRatio || 1, 1.5);
        w = innerWidth; h = innerHeight;
        for (const c of [sky, $('#party')]) { c.width = w * d; c.height = h * d; c.getContext('2d').setTransform(d, 0, 0, d, 0, 0); }
    };
    const paint = (time) => {
        const i = Math.max(1, SKY.findIndex((k) => k[0] >= shown));
        const [p0, t0, b0] = SKY[i - 1], [p1, t1, b1] = SKY[i], t = (shown - p0) / (p1 - p0);
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, mix(t0, t1, t)); g.addColorStop(1, mix(b0, b1, t));
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        const night = Math.max(0, (shown - .68) / .32), dawn = Math.max(0, 1 - shown / .1);
        ctx.fillStyle = '#fff6e9';
        for (const [x, y, r, n] of stars) {
            ctx.globalAlpha = Math.max(night, dawn * .5) * (.5 + .5 * Math.sin(time / 500 + n));
            ctx.fillRect(x * w, y * h * .8, r * 1.5, r * 1.5);
        }
        // The sun is the timer: its red part is the day that is left.
        const x = w * (.07 + .86 * shown), y = h * (.93 - .74 * Math.sin(Math.PI * (.02 + .96 * shown))), r = Math.min(w, h) * .065;
        ctx.globalAlpha = .22;
        const beat = calm ? 0 : Math.sin(time / 700) * r * .12;
        for (const k of [2.4, 1.8, 1.35]) { ctx.fillStyle = night > .5 ? '#a8dde0' : '#ffc43d'; ctx.beginPath(); ctx.arc(x, y, r * k + beat * k, 0, 7); ctx.fill(); }
        ctx.globalAlpha = .9;
        ctx.fillStyle = '#fff6e9'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        ctx.fillStyle = night > .5 ? '#0e6b78' : '#d63a1f'; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r * .86, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - shown)); ctx.fill();
        ctx.globalAlpha = 1;
        // Rolling hills give the horizon depth and drift at their own speed.
        for (const [k, col, amp] of [[1, 'rgba(4,34,39,.35)', 26], [1.7, 'rgba(4,34,39,.6)', 18]]) {
            ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, h);
            for (let px = 0; px <= w + 40; px += 40) ctx.lineTo(px, h - 40 / k - amp - amp * Math.sin(px / (170 / k) + shown * 14 * k + (calm ? 0 : time / 4000 * k)));
            ctx.lineTo(w, h); ctx.fill();
        }
    };
    const readScroll = () => {
        at = Math.min(1, Math.max(0, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)));
        const mins = Math.round((7 + at * 16) * 60 / 5) * 5;
        $('#hour').textContent = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
        $('#phase').textContent = mins < 720 ? 'morning' : mins < 1020 ? 'afternoon' : mins < 1260 ? 'evening' : 'night';
        if (calm) { shown = at; paint(0); }
    };
    addEventListener('scroll', readScroll, { passive: true });
    addEventListener('resize', () => { size(); readScroll(); if (calm) paint(0); });
    size(); readScroll();
    if (calm) paint(0);
    else requestAnimationFrame(function loop(time) { shown += (at - shown) * .08; paint(time); requestAnimationFrame(loop); });

    /* ---------- confetti ---------- */
    const party = $('#party').getContext('2d');
    let bits = [], raining = false;
    const fire = (x, y, n = 140) => {
        if (calm) return;
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 11;
            bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, r: Math.random() * 6, s: 6 + Math.random() * 8, c: ['#ffc43d', '#d63a1f', '#a9e5bb', '#fff6e9', '#ff6a2b', '#3fb5bd'][i % 6] });
        }
        if (raining) return;
        raining = true;
        requestAnimationFrame(function fall() {
            party.clearRect(0, 0, w, h);
            bits = bits.filter((b) => b.y < h + 40);
            for (const b of bits) {
                b.vy += .28; b.vx *= .985; b.x += b.vx; b.y += b.vy; b.r += .2;
                party.save(); party.translate(b.x, b.y); party.rotate(b.r); party.fillStyle = b.c; party.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2 * Math.abs(Math.sin(b.r)) + 2); party.restore();
            }
            if (bits.length) requestAnimationFrame(fall); else raining = false;
        });
    };
    const centre = (el) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };

    /* ---------- the hero timer: one minute passes each second ---------- */
    const disc = $('#disc'), range = $('#minutes'), clock = $('#clock'), task = $('#task'), start = $('#start'), done = $('#done'), say = $('#say'), timer = $('.timer');
    let left = +range.value * 60, tick = null, last = 0;
    const draw = (green) => {
        disc.style.setProperty('--turn', `${left / 10}deg`);
        disc.style.setProperty('--fill', green ? '#217a45' : 'var(--tomato)');
        clock.textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    };
    const stop = () => { clearInterval(tick); tick = null; start.textContent = 'Start'; timer.classList.remove('running'); };
    const name = () => task.value.trim() || 'your one thing';
    const rename = () => { $('#now').textContent = name(); $$('.you').forEach((el) => { el.textContent = name(); }); };
    const set = (mins) => { stop(); range.value = mins; left = +range.value * 60; done.disabled = true; say.textContent = 'This preview runs fast: one minute passes each second.'; draw(); };
    const fly = (from, to) => {
        if (!moving) return;
        const chip = document.createElement('span');
        chip.className = 'flyer'; chip.textContent = name(); chip.setAttribute('aria-hidden', 'true');
        document.body.append(chip);
        const a = centre(from), b = centre(to);
        gsap.fromTo(chip, { x: a[0], y: a[1], xPercent: -50, yPercent: -50 }, { x: b[0], duration: .75, ease: 'power1.inOut' });
        gsap.to(chip, { keyframes: [{ y: a[1] - 130, scale: 1.5, rotation: -8, duration: .35, ease: 'power2.out' }, { y: b[1], scale: .4, rotation: 10, duration: .4, ease: 'power2.in' }], onComplete: () => { chip.remove(); gsap.fromTo('.dial', { scale: 1.18 }, { scale: 1, duration: .7, ease: 'elastic.out(1, .35)' }); } });
    };
    $('#one').onsubmit = (e) => {
        e.preventDefault();
        rename();
        if (tick) { stop(); say.textContent = 'Paused.'; return; }
        if (left <= 0) left = +range.value * 60;
        if (left === +range.value * 60) fly(task, disc);
        last = performance.now();
        tick = setInterval(() => {
            const now = performance.now();
            left = Math.max(0, left - (now - last) * 0.06);
            last = now;
            draw();
            if (!left) { stop(); say.textContent = `Time is up for ${name()}. Press Done.`; }
        }, calm ? 1000 : 50);
        start.textContent = 'Pause';
        timer.classList.add('running');
        done.disabled = false;
        say.textContent = `Now: ${name()}. Only that.`;
    };
    done.onclick = () => { stop(); say.textContent = `Done: ${name()}. In the app this earns points and keeps your streak.`; left = 3600; draw(true); left = 0; done.disabled = true; fire(...centre(disc)); };
    task.oninput = rename;
    range.oninput = () => set(range.value);
    // Turn the disc by hand, like a kitchen timer.
    const turn = (e) => {
        const box = disc.getBoundingClientRect();
        const angle = Math.atan2(e.clientX - box.left - box.width / 2, box.top + box.height / 2 - e.clientY);
        const to = Math.round(((angle * 180) / Math.PI + 360) % 360 / 6) || 60, from = +range.value;
        // A kitchen timer stops at the top: dragging past it must not jump between 1 and 60.
        set(e.type === 'pointermove' && Math.abs(to - from) > 30 ? (from > 30 ? 60 : 1) : to);
    };
    disc.onpointerdown = (e) => { disc.setPointerCapture(e.pointerId); turn(e); };
    disc.onpointermove = (e) => { if (disc.hasPointerCapture(e.pointerId)) turn(e); };
    draw();

    /* ---------- the pile: throw cards, keep one ---------- */
    const keep = $('#keep'), cards = $$('.card');
    const choose = (card) => {
        cards.forEach((c) => c.classList.toggle('kept', c === card));
        task.value = card.textContent; rename(); set(range.value);
        keep.classList.add('full'); keep.classList.remove('over');
        keep.textContent = card.textContent;
        say.textContent = `${card.textContent} is ready. Press Start at the top.`;
        fire(...centre(keep), 70);
        if (moving) gsap.fromTo(keep, { scale: .6, rotation: -20 }, { scale: 1, rotation: 0, duration: .9, ease: 'elastic.out(1, .4)' });
    };
    cards.forEach((card) => { card.onclick = () => choose(card); });
    if (moving && window.Draggable) {
        // Held cards lift and lean with the hand; the chosen one glides home so it never covers the ring.
        const leans = new Map(cards.map((c) => [c, gsap.quickTo(c, 'skewX', { duration: .35, ease: 'power3.out' })]));
        const lift = (card, up) => gsap.to(card, { scale: up ? 1.1 : 1, boxShadow: up ? '0 24px 30px rgba(4,34,39,.5)' : '0 6px 0 rgba(8,47,53,1)', duration: .25, ease: 'power2.out' });
        const drop = (drag) => {
            if (!drag.hitTest(keep, '40%')) return;
            drag.tween?.kill();
            choose(drag.target);
            gsap.to(drag.target, { x: 0, y: 0, duration: .8, delay: .15, ease: 'power3.inOut', onUpdate: () => drag.update() });
        };
        Draggable.create(cards, {
            bounds: '#arena', inertia: true, edgeResistance: .75, zIndexBoost: true, minimumMovement: 6,
            onPress() { lift(this.target, true); },
            onRelease() { lift(this.target, false); leans.get(this.target)(0); },
            onDrag() { keep.classList.toggle('over', this.hitTest(keep, '40%')); leans.get(this.target)(gsap.utils.clamp(-10, 10, this.deltaX * .7)); },
            onDragEnd() { drop(this); },
            onThrowUpdate() { keep.classList.toggle('over', this.hitTest(keep, '40%')); },
            onThrowComplete() { if (!this.target.classList.contains('kept')) drop(this); keep.classList.remove('over'); },
            onClick() { choose(this.target); },
        });
        cards.forEach((card) => { card.onclick = (e) => { if (!e.detail) choose(card); }; }); // keyboard; pointers go through Draggable
    }

    /* ---------- a drawn year of work days ---------- */
    const greens = ['#12474d', '#2f8f63', '#7cc98a', '#a9e5bb'];
    $('#squares').append(...Array.from({ length: 182 }, (_, i) => { const s = document.createElement('i'); s.dataset.c = greens[(i * 7 + Math.floor(i / 9)) % 4]; return s; }));
    const light = (s) => { s.style.background = s.dataset.c; };

    /* ---------- the last button ---------- */
    let yeses = 0;
    $('#yes').onclick = () => {
        fire(...centre($('#yes')), 260);
        $('#cheer').textContent = ['Well done! See you tomorrow.', 'Still done. Go to bed.', 'Very, very done.'][Math.min(yeses++, 2)];
        if (moving) gsap.fromTo('#yes', { scale: .7 }, { scale: 1, duration: 1, ease: 'elastic.out(1.2, .3)' });
    };

    if (!moving) { $$('.squares i').forEach(light); return; }

    /* ---------- motion ---------- */
    document.documentElement.classList.add('pinned');
    // Letters fall in and then keep reacting to the pointer.
    $$('.hero .line').forEach((line) => { line.innerHTML = [...line.textContent].map((c) => `<span>${c}</span>`).join(''); });
    gsap.from('.hero .line > span', { yPercent: -140, rotation: () => gsap.utils.random(-60, 60), opacity: 0, duration: 1.1, ease: 'bounce.out', stagger: .035 });
    $$('.hero .line > span').forEach((s) => s.addEventListener('pointerenter', () => gsap.fromTo(s, { y: -26, rotation: gsap.utils.random(-20, 20) }, { y: 0, rotation: 0, duration: .9, ease: 'elastic.out(1, .35)' })));
    gsap.from('.timer', { y: 120, rotation: 8, opacity: 0, duration: 1.2, ease: 'elastic.out(1, .6)', delay: .25 });
    gsap.from('.intro > :not(h1)', { x: -60, opacity: 0, stagger: .12, delay: .6, duration: .6 });
    gsap.to('.line.hot', { rotation: -3, scale: 1.04, duration: 1.4, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    gsap.to('.intro', { yPercent: -18, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    // Headings arrive word by word.
    $$('.big').forEach((h2) => {
        const text = h2.textContent;
        h2.setAttribute('aria-label', text);
        h2.innerHTML = text.split(' ').map((word) => `<span class="word" aria-hidden="true">${word}</span>`).join(' ');
        if (!h2.closest('.day')) gsap.from(h2.children, { y: 80, rotation: 12, opacity: 0, stagger: .07, duration: .8, ease: 'back.out(2)', scrollTrigger: { trigger: h2, start: 'top 88%' } });
    });

    gsap.from(cards, { y: -400, rotation: () => gsap.utils.random(-90, 90), opacity: 0, stagger: .1, duration: 1.1, ease: 'bounce.out', scrollTrigger: { trigger: '#arena', start: 'top 75%' } });
    gsap.to('.keep', { boxShadow: '0 0 0 18px rgba(255,210,63,0)', startAt: { boxShadow: '0 0 0 0 rgba(255,210,63,.6)' }, duration: 1.6, repeat: -1 });

    // The pinned story: write, start (the disc empties as you scroll), done.
    const [write, run, fin] = $$('.scene');
    const count = $('.count'), wedge = $('.wedge'), typed = $('.typed .you');
    const bitsBox = $('.burst');
    bitsBox.append(...Array.from({ length: 36 }, (_, i) => { const b = document.createElement('i'); b.style.background = ['#ffc43d', '#d63a1f', '#0e6b78', '#217a45'][i % 4]; return b; }));
    const state = { secs: 1500, type: 0, pts: 0 };
    gsap.set([run, fin], { autoAlpha: 0 });
    const story = gsap.timeline({ defaults: { ease: 'power2.inOut' }, scrollTrigger: { trigger: '.day > .wrap', start: 'top top', end: '+=2600', pin: true, scrub: .6, anticipatePin: 1 } });
    story
        .fromTo(state, { type: 0 }, { type: 1, duration: 1, ease: 'none', onUpdate: () => { const n = name(); typed.textContent = n.slice(0, Math.round(n.length * state.type)); } })
        .fromTo('.s-write .fake', { scale: 1 }, { scale: .9, duration: .12, yoyo: true, repeat: 1 })
        .fromTo('.cols .new', { y: -150, x: -90, scale: 1.8, rotation: -20, opacity: 0 }, { y: 0, x: 0, scale: 1, rotation: 0, opacity: 1, duration: .7, ease: 'back.out(1.6)' })
        .to(write, { autoAlpha: 0, scale: .6, rotationY: 40, xPercent: -30, duration: .6 }, '+=.3')
        .fromTo(run, { autoAlpha: 0, xPercent: 40 }, { autoAlpha: 1, xPercent: 0, duration: .5 }, '>')
        .fromTo('.s-start .mock', { scaleX: 2, rotationY: -35 }, { scaleX: 1, rotationY: 0, duration: .7 }, '<')
        .fromTo(state, { secs: 1500 }, { secs: 0, duration: 2, ease: 'none', onUpdate: () => {
            count.textContent = `${Math.floor(state.secs / 60)}:${String(Math.floor(state.secs % 60)).padStart(2, '0')}`;
            wedge.style.setProperty('--turn', `${state.secs / 10}deg`);
        } })
        .to('.s-start .go', { scale: 1.12, duration: .15, yoyo: true, repeat: 1 })
        .to(run, { autoAlpha: 0, scale: .7, yPercent: -20, duration: .5 })
        .fromTo(fin, { autoAlpha: 0, scale: 1.4 }, { autoAlpha: 1, scale: 1, duration: .5 }, '>')
        .fromTo('.tick', { scale: 0, rotation: -180 }, { scale: 1, rotation: 0, duration: .6, ease: 'back.out(3)' }, '<.1')
        .fromTo('.burst i', { x: 0, y: 0, opacity: 1 }, { x: (i) => Math.cos(i * 1.7) * (60 + (i % 5) * 26), y: (i) => Math.sin(i * 1.7) * (60 + (i % 4) * 34), rotation: (i) => i * 47, opacity: .9, duration: .9, ease: 'power3.out' }, '<')
        .fromTo(state, { pts: 0 }, { pts: 25, duration: .7, ease: 'none', onUpdate: () => { $('.points').textContent = Math.round(state.pts); } }, '<')
        .to({}, { duration: .5 });

    // Ribbons slide with the scroll and lean with its speed.
    $$('.run').forEach((r, i) => {
        gsap.fromTo(r, { x: i ? -200 : 0 }, { x: i ? 200 : -500, ease: 'none', scrollTrigger: { trigger: '.ticker', start: 'top bottom', end: 'bottom top', scrub: .5 } });
    });
    const lean = gsap.quickTo('.run', 'skewX', { duration: .4 });
    ScrollTrigger.create({ onUpdate: (s) => lean(gsap.utils.clamp(-14, 14, s.getVelocity() / -200)) });
    ScrollTrigger.addEventListener('scrollEnd', () => lean(0));

    $$('.fan figure').forEach((f, i) => gsap.from(f, { y: 160, rotationX: 38, rotationY: i % 2 ? -18 : 18, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: f, start: 'top 92%' } }));
    gsap.fromTo('.squares i', { scale: 0, rotation: 90 }, { scale: 1, rotation: 0, duration: .5, ease: 'back.out(3)', stagger: { each: .006, from: 'start', onStart() { this.targets().forEach(light); } }, scrollTrigger: { trigger: '.heat', start: 'top 85%' } });
    gsap.from('.price > div', { y: 120, rotation: (i) => (i ? 9 : -9), opacity: 0, duration: 1, ease: 'elastic.out(1, .6)', stagger: .15, scrollTrigger: { trigger: '.price', start: 'top 85%' } });
    gsap.from('#yes', { scale: 0, rotation: -360, duration: 1.1, ease: 'back.out(1.8)', scrollTrigger: { trigger: '#yes', start: 'top 92%' } });

    // Cards tilt towards the pointer; buttons lean in.
    if (matchMedia('(pointer: fine)').matches) {
        $$('.tilt, .fan figure, .timer').forEach((el) => {
            el.addEventListener('pointermove', (e) => {
                const b = el.getBoundingClientRect();
                gsap.to(el, { rotationY: ((e.clientX - b.left) / b.width - .5) * 10, rotationX: ((e.clientY - b.top) / b.height - .5) * -10, transformPerspective: 900, duration: .3 });
            });
            el.addEventListener('pointerleave', () => gsap.to(el, { rotationX: 0, rotationY: 0, duration: .6 }));
        });
        // A trail of little discs follows the pointer.
        const trail = Array.from({ length: 6 }, (_, i) => {
            const dot = document.createElement('i');
            dot.setAttribute('aria-hidden', 'true');
            dot.style.cssText = `position:fixed;left:0;top:0;z-index:23;pointer-events:none;border-radius:50%;width:${16 - i * 2}px;height:${16 - i * 2}px;margin:${i - 8}px;background:${i % 2 ? '#d63a1f' : '#ffc43d'};opacity:0`;
            document.body.append(dot);
            return [gsap.quickTo(dot, 'x', { duration: .08 + i * .07 }), gsap.quickTo(dot, 'y', { duration: .08 + i * .07 }), dot];
        });
        addEventListener('pointermove', (e) => trail.forEach(([x, y, dot], i) => { dot.style.opacity = .85 - i * .1; x(e.clientX + 14); y(e.clientY + 14); }));
    }
    addEventListener('load', () => ScrollTrigger.refresh());
})();

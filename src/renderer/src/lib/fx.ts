// Small celebrations drawn with the browser's own animation API. None of them blocks a click:
// every piece ignores the pointer and removes itself. All are skipped with reduced motion.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const COLORS = ['#e8175d', '#ffd23f', '#5b2be0', '#0b7a55', '#ff6a2b'];

function piece(css: string, frames: Keyframe[], options: KeyframeAnimationOptions) {
    const el = document.createElement('span');
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `position:fixed;z-index:10001;pointer-events:none;${css}`;
    document.body.appendChild(el);
    el.animate(frames, { fill: 'forwards', ...options }).onfinish = () => el.remove();
    return el;
}

export const centre = (el: Element) => {
    const b = el.getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2] as const;
};

/** Confetti out of one point, with an optional word floating up. */
export function burst(x: number, y: number, word = '', count = 36) {
    if (calm()) return;
    for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const far = 50 + Math.random() * 130;
        const dx = Math.cos(a) * far;
        const dy = Math.sin(a) * far - 40;
        piece(`left:${x}px;top:${y}px;width:${6 + (i % 3) * 3}px;height:${9 + (i % 2) * 5}px;border-radius:3px;background:${COLORS[i % COLORS.length]}`, [
            { transform: 'translate(-50%,-50%)', opacity: 1 },
            { transform: `translate(${dx}px,${dy}px) rotate(${i * 67}deg)`, opacity: 1, offset: 0.6 },
            { transform: `translate(${dx * 1.15}px,${dy + 130}px) rotate(${i * 120}deg)`, opacity: 0 },
        ], { duration: 900 + (i % 5) * 100, easing: 'cubic-bezier(.15,.7,.4,1)' });
    }
    if (word) {
        piece(`left:${x}px;top:${y}px;font-weight:700;font-size:1.75rem;color:#140a2e;background:#ffd23f;border:3px solid #140a2e;border-radius:99px;padding:0 .9rem;white-space:nowrap`, [
            { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
            { transform: 'translate(-50%,-190%) scale(1.15)', opacity: 1, offset: 0.25 },
            { transform: 'translate(-50%,-260%) scale(1)', opacity: 1, offset: 0.8 },
            { transform: 'translate(-50%,-320%) scale(.9)', opacity: 0 },
        ], { duration: 1500, easing: 'ease-out' }).textContent = word;
    }
}

/** A copy of some words arcs from one place to another. The real thing is already there. */
export function flyText(text: string, from: Element, to: Element | null) {
    if (calm() || !to) return;
    const [x1, y1] = centre(from);
    const [x2, y2] = centre(to);
    piece('left:0;top:0;font-weight:700;background:#ffd23f;color:#140a2e;border:3px solid #140a2e;border-radius:99px;padding:.25rem 1rem;max-width:16rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', [
        { transform: `translate(${x1}px,${y1}px) translate(-50%,-50%)` },
        { transform: `translate(${(x1 + x2) / 2}px,${Math.min(y1, y2) - 90}px) translate(-50%,-50%) scale(1.3) rotate(-8deg)`, offset: 0.45 },
        { transform: `translate(${x2}px,${y2}px) translate(-50%,-50%) scale(.4) rotate(6deg)`, opacity: 0.2 },
    ], { duration: 650, easing: 'ease-in-out' }).textContent = text;
}

const places = new Map<string, DOMRect>();
/** Set before a move that the eye already followed, such as a drag. */
export const landed = new Set<string>();
export const remember = (id: string, el: Element) => { places.set(id, el.getBoundingClientRect()); };

/** If this card was somewhere else a moment ago, a ghost of it flies over. */
export function arrive(id: string, el: HTMLElement) {
    const old = places.get(id);
    places.delete(id);
    if (landed.delete(id) || !old || calm()) return;
    const now = el.getBoundingClientRect();
    const dx = now.left - old.left;
    const dy = now.top - old.top;
    if (Math.hypot(dx, dy) < 40) return;
    const ghost = el.cloneNode(true) as HTMLElement;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    ghost.style.cssText = `position:fixed;left:${old.left}px;top:${old.top}px;width:${old.width}px;margin:0;z-index:10000;pointer-events:none;animation:none`;
    document.body.appendChild(ghost);
    ghost.animate([
        { transform: 'none' },
        { transform: `translate(${dx / 2}px,${dy / 2 - 70}px) rotate(${dx > 0 ? 8 : -8}deg) scale(1.08)`, offset: 0.5 },
        { transform: `translate(${dx}px,${dy}px)`, opacity: 0.4 },
    ], { duration: 520, easing: 'ease-in-out' }).onfinish = () => ghost.remove();
}

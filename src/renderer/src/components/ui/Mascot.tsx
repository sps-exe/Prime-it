/** The kitchen timer with a face, for places with nothing in them yet. */
export function Mascot({ className = 'w-14 h-14' }: { className?: string }) {
    return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className={`mascot mx-auto ${className}`}>
            <circle cx="32" cy="32" r="28" fill="#fff" stroke="#082f35" strokeWidth="4" />
            <path className="mascot-hand" d="M32 32V8a24 24 0 0 1 21 36Z" fill="#ffc43d" />
            <g className="mascot-eyes" fill="#082f35"><circle cx="23" cy="30" r="4" /><circle cx="41" cy="30" r="4" /></g>
            <path d="M22 41q10 9 20 0" fill="none" stroke="#082f35" strokeWidth="4" strokeLinecap="round" />
        </svg>
    );
}

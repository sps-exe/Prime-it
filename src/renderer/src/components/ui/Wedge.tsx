/** Time as a shape: the red part of a kitchen timer. `part` is 0..1 of a full turn. */
export function Wedge({ part, className = 'w-4 h-4', color = 'var(--color-tomato)', children }: { part: number; className?: string; color?: string; children?: React.ReactNode }) {
    const turn = Math.min(Math.max(part, 0), 1) * 360;
    return (
        <span aria-hidden={children ? undefined : true} className={`relative inline-block shrink-0 rounded-full border-2 border-ink ${className}`} style={{ background: `conic-gradient(${color} ${turn}deg, #fff 0)` }}>
            {children}
        </span>
    );
}

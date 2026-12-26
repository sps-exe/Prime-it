import { clsx } from 'clsx';
import type { List } from '../../types';

/** The list's picture, or its first letter on its colour (class name or hex). */
export function ListBadge({ list, small }: { list: List; small?: boolean }) {
    const size = small ? 'w-5 h-5 rounded text-sm' : 'w-10 h-10 rounded-xl text-base';
    if (list.icon) return <img src={list.icon} alt="" className={clsx(size, 'object-cover shrink-0')} />;
    const hex = list.color?.startsWith('#');
    return (
        <span aria-hidden className={clsx(size, 'shrink-0 flex items-center justify-center font-bold text-white border-2 border-ink [text-shadow:0_1px_2px_rgb(0_0_0/0.7)]', !hex && list.color)} style={hex ? { backgroundColor: list.color } : undefined}>
            {list.name[0]?.toUpperCase()}
        </span>
    );
}

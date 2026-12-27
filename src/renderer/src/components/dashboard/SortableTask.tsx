import { useLayoutEffect, useRef } from 'react';
import { arrive, remember } from '../../lib/fx';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Task } from '../../types';
import { TaskCard } from './TaskCard';

interface SortableTaskProps {
    task: Task;
}

export function SortableTask({ task }: SortableTaskProps) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({
        id: task.id,
        data: {
            type: 'TASK',
            task
        }
    });

    // A card that changes column is flown there.
    const card = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const el = card.current!;
        arrive(task.id, el);
        return () => remember(task.id, el);
    }, [task.id]);

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
    };

    return (
        <div ref={setNodeRef} style={style} {...attributes} {...listeners} className="cursor-grab select-none" role="group" aria-label={task.title}>
            <div ref={card} className="pop-in"><TaskCard task={task} /></div>
        </div>
    );
}

import type { ColumnId } from '../../types';

export const COLUMNS: { id: ColumnId; title: string; hint: string }[] = [
    { id: 'backlog', title: 'Later', hint: 'Some day' },
    { id: 'this-week', title: 'This Week', hint: 'Soon' },
    { id: 'today', title: 'Today', hint: 'Do these now' },
    { id: 'done', title: 'Done', hint: 'Finished' },
];

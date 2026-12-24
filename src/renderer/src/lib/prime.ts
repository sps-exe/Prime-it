import type { NavigateFunction } from 'react-router-dom';
import { useTaskStore } from '../store/useTaskStore';
import { invoke } from './env';

/** "Prime-it now": pick the task, start the clock and shrink into the side panel. */
export function startOn(taskId: string | undefined, navigate: NavigateFunction) {
    const store = useTaskStore.getState();
    if (taskId) {
        store.endBreak();
        store.setActiveTask(taskId);
        store.startTimer();
    }
    void invoke('set-overlay-mode', true);
    navigate('/focus');
}

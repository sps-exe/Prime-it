import { Plus, Folders, Archive } from 'lucide-react';
import { clsx } from 'clsx';

interface ListNavProps {
    onCreateList: () => void;
    currentView: 'active' | 'archived';
    onViewChange: (view: 'active' | 'archived') => void;
}

export function ListNav({ onCreateList, currentView, onViewChange }: ListNavProps) {
    const tab = (view: ListNavProps['currentView']) => clsx('btn w-full !justify-start', currentView === view && '!border-purple-500');
    return (
        <div className="space-y-2">
            <button onClick={onCreateList} className="btn w-full !justify-start"><Plus className="w-4 h-4" /> New list</button>
            <button onClick={() => onViewChange('active')} aria-pressed={currentView === 'active'} className={tab('active')}><Folders className="w-4 h-4" /> My lists</button>
            <button onClick={() => onViewChange('archived')} aria-pressed={currentView === 'archived'} className={tab('archived')}><Archive className="w-4 h-4" /> Archived</button>
        </div>
    );
}

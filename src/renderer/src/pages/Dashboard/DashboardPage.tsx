import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MoreVertical, Edit2, Copy, Archive, ArchiveRestore, Trash2, FolderOpen, Plus, ArrowLeft } from 'lucide-react';
import { DashboardHeader } from '../../components/dashboard/DashboardHeader';
import { CreateListModal } from '../../components/dashboard/CreateListModal';
import { BoardView } from '../../components/dashboard/BoardView';
import { NextStep } from '../../components/dashboard/NextStep';
import { Mascot } from '../../components/ui/Mascot';
import { ListBadge } from '../../components/dashboard/ListBadge';
import { useTaskStore } from '../../store/useTaskStore';
import { List } from '../../types';

const MAX_LISTS = 8;
const item = 'w-full text-left px-4 py-3 text-sm hover:bg-ground flex items-center gap-2';

export default function DashboardPage() {
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    useEffect(() => {
        const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenMenuId(null); };
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, []);
    const [viewMode, setViewMode] = useState<'active' | 'archived'>('active');
    const [editingList, setEditingList] = useState<List | null>(null);
    const [params, setParams] = useSearchParams();

    const { lists, tasks, addList, updateList, deleteList, duplicateList, toggleArchiveList, say } = useTaskStore();

    const activeListId = params.get('list');
    const open = (id: string | null) => setParams(id ? { list: id } : {});
    const shown = lists.filter((l) => (viewMode === 'active' ? !l.archived : l.archived));
    const full = () => {
        if (lists.length < MAX_LISTS) return false;
        say(`You can have up to ${MAX_LISTS} lists. Delete one first.`);
        return true;
    };

    const handleCreateOrUpdateList = (name: string, color: string, icon?: string) => {
        if (editingList) updateList(editingList.id, { name, color, icon });
        else if (!full()) open(addList(name, color, icon));
        setEditingList(null);
        setIsCreateModalOpen(false);
    };

    if (activeListId) return <BoardView listId={activeListId} onBack={() => open(null)} />;

    return (
        <div onClick={() => setOpenMenuId(null)} className="pb-2">
            <DashboardHeader />
            <NextStep />

            <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-bold text-2xl">{viewMode === 'active' ? 'Your lists' : 'Put away lists'}</h2>
                        {viewMode === 'archived'
                            ? <button className="btn" onClick={() => setViewMode('active')}><ArrowLeft className="w-4 h-4" /> My lists</button>
                            : lists.some((l) => l.archived) && <button className="btn" onClick={() => setViewMode('archived')}><Archive className="w-4 h-4" /> Put away</button>}
                    </div>
                    {shown.length === 0 && viewMode === 'archived' && <div className="text-center py-4"><Mascot /><p className="text-mute">Nothing here yet.</p></div>}
                    <div className="stagger grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))]">
                        {shown.map((list) => {
                            const todo = tasks.filter((t) => t.listId === list.id && t.columnId !== 'done').length;
                            return (
                                <div key={list.id} className={`panel relative p-4 flex flex-col gap-3 transition-[translate,rotate,box-shadow] hover:-translate-y-1.5 hover:-rotate-1 hover:shadow-xl hover:!border-sea hover:z-10 ${openMenuId === list.id ? '!z-20 !rotate-0' : ''}`}>
                                    <div className="flex items-center gap-3">
                                        <ListBadge list={list} />
                                        <h3 className="flex-1 min-w-0 line-clamp-2 break-words font-bold text-lg">{list.name}</h3>
                                        <div className="relative">
                                            <button
                                                aria-label={`More for ${list.name}`}
                                                aria-expanded={openMenuId === list.id}
                                                onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === list.id ? null : list.id); }}
                                                className="btn !px-3"
                                            >
                                                <MoreVertical className="w-4 h-4" />
                                            </button>
                                            {openMenuId === list.id && (
                                                <div ref={(menu) => menu?.scrollIntoView({ block: 'nearest' })} className="scroll-mb-28 absolute right-0 top-12 w-48 panel !border-ink !rounded-xl shadow-xl z-40 overflow-hidden">
                                                    <button className={item} onClick={() => { setEditingList(list); setIsCreateModalOpen(true); }}><Edit2 className="w-4 h-4" /> Edit list</button>
                                                    <button className={item} onClick={() => { if (!full()) duplicateList(list.id); }}><Copy className="w-4 h-4" /> Copy list</button>
                                                    <button className={item} onClick={() => toggleArchiveList(list.id)}>
                                                        {list.archived ? <><ArchiveRestore className="w-4 h-4" /> Bring back</> : <><Archive className="w-4 h-4" /> Put away</>}
                                                    </button>
                                                    {!['default-1', 'default-2'].includes(list.id) && (
                                                        <button className={`${item} !text-tomato`} onClick={() => deleteList(list.id)}><Trash2 className="w-4 h-4" /> Delete list</button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <p className="text-mute"><span className="text-4xl font-bold text-ink mr-2">{todo}</span>to do</p>
                                    <button className="btn w-full" onClick={() => open(list.id)}><FolderOpen className="w-4 h-4" /> Open</button>
                                </div>
                            );
                        })}
                        {viewMode === 'active' && (
                            <button onClick={() => { if (!full()) { setEditingList(null); setIsCreateModalOpen(true); } }} className="min-h-28 rounded-3xl border-2 border-dashed border-mute flex items-center justify-center gap-2 font-bold hover:bg-white">
                                <Plus className="w-5 h-5" /> New list
                            </button>
                        )}
                    </div>
            </div>

            <CreateListModal
                isOpen={isCreateModalOpen}
                onClose={() => { setIsCreateModalOpen(false); setEditingList(null); }}
                onConfirm={handleCreateOrUpdateList}
                listToEdit={editingList}
            />
        </div>
    );
}

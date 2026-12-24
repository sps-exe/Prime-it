import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MoreVertical, Edit2, Copy, Archive, ArchiveRestore, Trash2, FolderOpen } from 'lucide-react';
import { DashboardHeader } from '../../components/dashboard/DashboardHeader';
import { CreateListModal } from '../../components/dashboard/CreateListModal';
import { BoardView } from '../../components/dashboard/BoardView';
import { ProductivityTimer } from '../../components/dashboard/ProductivityTimer';
import { HeatMap } from '../../components/dashboard/HeatMap';
import { ListNav } from '../../components/dashboard/ListNav';
import { NextStep } from '../../components/dashboard/NextStep';
import { ListBadge } from '../../components/dashboard/ListBadge';
import { useTaskStore } from '../../store/useTaskStore';
import { List } from '../../types';

const MAX_LISTS = 8;
const item = 'w-full text-left px-4 py-3 text-sm text-gray-200 hover:bg-white/10 flex items-center gap-2';

export default function DashboardPage() {
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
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

            <div className="flex flex-col-reverse md:flex-row gap-4 lg:gap-6">
                <aside className="md:w-60 shrink-0 space-y-4">
                    <ProductivityTimer />
                    <ListNav
                        onCreateList={() => { if (!full()) { setEditingList(null); setIsCreateModalOpen(true); } }}
                        currentView={viewMode}
                        onViewChange={setViewMode}
                    />
                </aside>

                <div className="flex-1 min-w-0 flex flex-col gap-4 lg:gap-6">
                    <h2 className="font-bold text-lg -mb-2">{viewMode === 'active' ? 'Your lists' : 'Put away (archived) lists'}</h2>
                    {shown.length === 0 && <p className="text-gray-400">Nothing here yet.</p>}
                    <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
                        {shown.map((list) => {
                            const todo = tasks.filter((t) => t.listId === list.id && t.columnId !== 'done').length;
                            return (
                                <div key={list.id} className="bg-[#0f0f13] border border-purple-500/30 rounded-3xl p-4 flex flex-col gap-3">
                                    <div className="flex items-center gap-3">
                                        <ListBadge list={list} />
                                        <h3 className="flex-1 min-w-0 truncate font-bold text-lg">{list.name}</h3>
                                        <div className="relative">
                                            <button
                                                aria-label={`More for ${list.name}`}
                                                aria-expanded={openMenuId === list.id}
                                                onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === list.id ? null : list.id); }}
                                                className="btn !px-2.5 !gap-1 text-sm"
                                            >
                                                <MoreVertical className="w-4 h-4" /> More
                                            </button>
                                            {openMenuId === list.id && (
                                                <div className="absolute right-0 top-12 w-48 bg-[#1a1a20] border border-white/15 rounded-xl shadow-xl z-40 overflow-hidden">
                                                    <button className={item} onClick={() => { setEditingList(list); setIsCreateModalOpen(true); }}><Edit2 className="w-4 h-4" /> Edit list</button>
                                                    <button className={item} onClick={() => { if (!full()) duplicateList(list.id); }}><Copy className="w-4 h-4" /> Copy list</button>
                                                    <button className={item} onClick={() => toggleArchiveList(list.id)}>
                                                        {list.archived ? <><ArchiveRestore className="w-4 h-4" /> Bring back</> : <><Archive className="w-4 h-4" /> Archive</>}
                                                    </button>
                                                    {!['default-1', 'default-2'].includes(list.id) && (
                                                        <button className={`${item} !text-red-400`} onClick={() => deleteList(list.id)}><Trash2 className="w-4 h-4" /> Delete list</button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <p className="text-gray-300"><span className="text-3xl font-bold text-white mr-2">{todo}</span>to do</p>
                                    <button className="btn w-full" onClick={() => open(list.id)}><FolderOpen className="w-4 h-4" /> Open</button>
                                </div>
                            );
                        })}
                    </div>
                    <HeatMap />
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

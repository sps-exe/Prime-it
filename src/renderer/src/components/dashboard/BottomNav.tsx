import { useNavigate, useLocation } from 'react-router-dom';
import { Home, BarChart3, Sparkles, Lock, Settings } from 'lucide-react';
import { useState } from 'react';
import { clsx } from 'clsx';
import { useTaskStore } from '../../store/useTaskStore';
import { PaywallModal } from '../common/PaywallModal';

export function BottomNav() {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const isPremium = useTaskStore((state) => state.isPremium());
    const [isPaywallOpen, setIsPaywallOpen] = useState(false);
    const tab = (path: string) => clsx('btn max-[500px]:!flex-col max-[500px]:!gap-0.5 max-[500px]:!px-2 max-[500px]:!py-1 max-[500px]:!text-sm', pathname === path ? '!bg-sun pop-in' : '!border-transparent !shadow-none');

    return (
        <>
            <nav className="bg-white border-2 border-ink rounded-2xl p-1.5 flex items-center gap-1">
                <button onClick={() => navigate('/dashboard')} className={tab('/dashboard')}><Home className="w-4 h-4" /> Home</button>
                <button onClick={() => navigate('/reports')} className={tab('/reports')}><BarChart3 className="w-4 h-4" /> Reports</button>
                <button onClick={() => (isPremium ? navigate('/ai') : setIsPaywallOpen(true))} className={tab('/ai')}>
                    <Sparkles className="w-4 h-4" /> <span className="whitespace-nowrap">AI Coach {!isPremium && <Lock className="inline w-3.5 h-3.5 text-tomato" aria-label="Pro" />}</span>
                </button>
                <button onClick={() => navigate('/settings')} className={tab('/settings')}><Settings className="w-4 h-4" /> Settings</button>
            </nav>
            <PaywallModal isOpen={isPaywallOpen} onClose={() => setIsPaywallOpen(false)} />
        </>
    );
}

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
    const tab = (path: string) => clsx('btn !rounded-full !border-transparent', pathname === path ? 'btn-main' : '!bg-transparent');

    return (
        <>
            <nav className="bg-[#0f0f13] border border-purple-500/40 rounded-full p-1 flex items-center gap-1 shadow-2xl">
                <button onClick={() => navigate('/dashboard')} className={tab('/dashboard')}><Home className="w-4 h-4" /> Home</button>
                <button onClick={() => navigate('/reports')} className={tab('/reports')}><BarChart3 className="w-4 h-4" /> Reports</button>
                <button onClick={() => (isPremium ? navigate('/ai') : setIsPaywallOpen(true))} className={tab('/ai')}>
                    <Sparkles className="w-4 h-4" /> AI Coach {!isPremium && <Lock className="w-3.5 h-3.5 text-amber-400" aria-label="Pro" />}
                </button>
                <button onClick={() => navigate('/settings')} className={tab('/settings')}><Settings className="w-4 h-4" /> Settings</button>
            </nav>
            <PaywallModal isOpen={isPaywallOpen} onClose={() => setIsPaywallOpen(false)} />
        </>
    );
}

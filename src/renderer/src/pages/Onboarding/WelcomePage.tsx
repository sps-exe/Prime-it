import { Link, useNavigate, Navigate } from 'react-router-dom';
import { ArrowRight, PencilLine, Play, PartyPopper } from 'lucide-react';
import { useUserStore } from '../../store/useUserStore';
import { hasAccounts, openExternal } from '../../lib/env';
import { localUser } from '../../lib/auth';

const STEPS = [
    { icon: PencilLine, title: '1. Write what to do', text: 'One small thing, like “Math homework”.' },
    { icon: Play, title: '2. Press Start', text: 'A small window counts down while you work.' },
    { icon: PartyPopper, title: '3. Press Done', text: 'You get a cheer, points and a streak.' },
];
const SITE = 'https://sps-exe.github.io/Prime-it/';

export default function WelcomePage() {
    const navigate = useNavigate();
    const { user, isOnboarded, setUser, completeOnboarding } = useUserStore();
    if (user && isOnboarded) return <Navigate to="/dashboard" replace />;

    const start = () => {
        if (hasAccounts) return navigate('/auth');
        setUser(localUser);
        completeOnboarding();
        navigate('/dashboard');
    };

    return (
        <div className="text-center">
            <h1 className="text-5xl font-black mb-1">Prime-it<span className="text-purple-500">.</span></h1>
            <p className="text-gray-300 mb-6">Do one thing at a time.</p>
            <ol className="space-y-3 text-left mb-6">
                {STEPS.map(({ icon: Icon, title, text }) => (
                    <li key={title} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#13141b] p-4">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-blue-600"><Icon className="w-6 h-6" /></span>
                        <span><span className="block font-bold">{title}</span><span className="text-sm text-gray-300">{text}</span></span>
                    </li>
                ))}
            </ol>
            <button className="btn btn-main w-full !min-h-14 text-lg" onClick={start} autoFocus>Let’s go <ArrowRight className="w-5 h-5" /></button>
            {!hasAccounts && <p className="mt-3 text-sm text-gray-400">This copy has no account server, so everything stays on this computer.</p>}
            <p className="mt-4 text-sm text-gray-400">
                <button className="underline" onClick={() => openExternal(`${SITE}terms.html`)}>Terms</button>
                {' · '}
                <button className="underline" onClick={() => openExternal(`${SITE}privacy.html`)}>Privacy</button>
                {hasAccounts && <> · <Link className="underline" to="/auth">I already have an account</Link></>}
            </p>
        </div>
    );
}

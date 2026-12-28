import { Link, useNavigate, Navigate } from 'react-router-dom';
import { ArrowRight, PencilLine, Play, PartyPopper } from 'lucide-react';
import { useUserStore } from '../../store/useUserStore';
import { hasAccounts, openExternal } from '../../lib/env';
import { localUser } from '../../lib/auth';
import { Mascot } from '../../components/ui/Mascot';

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
            <Mascot className="w-24 h-24 mb-2" />
            <h1 className="pop-in text-6xl font-bold mb-1">Prime-it</h1>
            <p className="text-lg mb-6">Do one thing at a time.</p>
            <ol className="stagger space-y-3 text-left text-ink mb-6">
                {STEPS.map(({ icon: Icon, title, text }) => (
                    <li key={title} className="flex items-center gap-4 panel p-4">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-sun"><Icon className="w-6 h-6" /></span>
                        <span><span className="block font-bold">{title}</span><span className="text-sm text-mute">{text}</span></span>
                    </li>
                ))}
            </ol>
            <button className="btn btn-main w-full !min-h-14 text-lg" onClick={start} ref={(b) => b?.focus({ preventScroll: true })}>Let’s go <ArrowRight className="w-5 h-5" /></button>
            {!hasAccounts && <p className="mt-3 text-sm">This copy has no account server, so everything stays on this computer.</p>}
            <p className="mt-4 text-sm">
                <button className="underline" onClick={() => openExternal(`${SITE}terms.html`)}>Terms</button>
                {' · '}
                <button className="underline" onClick={() => openExternal(`${SITE}privacy.html`)}>Privacy</button>
                {hasAccounts && <> · <Link className="underline" to="/auth">I already have an account</Link></>}
            </p>
        </div>
    );
}

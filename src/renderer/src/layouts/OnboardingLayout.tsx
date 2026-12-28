import { Outlet, useLocation } from 'react-router-dom';
import { skyNow } from '../lib/sky';

export function OnboardingLayout() {
    const { pathname } = useLocation();
    return (
        <div className="sky h-screen w-full overflow-x-hidden overflow-y-auto" style={{ background: skyNow() }}>
            <span aria-hidden className="orb w-72 h-72 -right-16 -top-16" />
            <span aria-hidden className="orb w-48 h-48 -left-10 bottom-6 [animation-delay:-3s]" />
            <div className="relative min-h-full flex items-center justify-center p-4">
                <div key={pathname} className="enter w-full max-w-[480px]">
                    <Outlet />
                </div>
            </div>
        </div>
    );
}

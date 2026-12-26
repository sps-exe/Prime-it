import { Outlet } from 'react-router-dom';

export function OnboardingLayout() {
    return (
        <div className="h-screen w-full overflow-auto bg-ground text-ink relative">
            <div className="relative min-h-full flex items-center justify-center p-4">
                <div className="w-full max-w-[480px]">
                    <Outlet />
                </div>
            </div>
        </div>
    );
}

import { Outlet } from 'react-router-dom';

export function OnboardingLayout() {
    return (
        <div className="h-screen w-full overflow-auto bg-[#0a0a0f] text-white relative">
            <div className="fixed top-[-20%] left-[-10%] w-[600px] h-[600px] bg-purple-600/15 rounded-full blur-[120px] pointer-events-none" />
            <div className="fixed bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[100px] pointer-events-none" />
            <div className="relative min-h-full flex items-center justify-center p-4">
                <div className="w-full max-w-[480px]">
                    <Outlet />
                </div>
            </div>
        </div>
    );
}

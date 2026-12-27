import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { BottomNav } from '../components/dashboard/BottomNav';
import { DemoBar } from '../components/DemoBar';
import { useUserStore } from '../store/useUserStore';

export function DashboardLayout() {
    const { user, isOnboarded } = useUserStore();
    const { pathname, search } = useLocation();

    // Redirect to the first-run guide if not signed in
    if (!user || !isOnboarded) {
        return <Navigate to="/welcome" replace />;
    }

    return (
        <div className="h-screen w-full bg-ground text-ink flex flex-col overflow-hidden">
            <DemoBar />
            {/* Main Scrollable Area */}
            <div className="flex-1 min-h-0 overflow-auto p-4 lg:p-6">
                <div key={pathname + search} className="enter w-full max-w-7xl mx-auto h-full">
                    <Outlet />
                </div>
            </div>

            {/* Bottom Nav: a real footer, so it never covers the page */}
            <div className="flex justify-center py-2">
                <BottomNav />
            </div>
        </div>
    );
}

import { Outlet } from 'react-router-dom';

export function OverlayLayout() {
    return (
        <div className="h-screen w-full overflow-hidden bg-[#0f0f13] text-white font-sans">
            <Outlet />
        </div>
    );
}

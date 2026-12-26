import { Outlet } from 'react-router-dom';

export function OverlayLayout() {
    return (
        <div className="h-screen w-full overflow-hidden bg-ground text-ink font-sans">
            <Outlet />
        </div>
    );
}

import { Outlet } from 'react-router-dom';
import { skyNow } from '../lib/sky';

export function OverlayLayout() {
    return (
        <div className="sky enter h-screen w-full overflow-hidden font-sans" style={{ background: skyNow() }}>
            <Outlet />
        </div>
    );
}

import { BrowserWindow, screen, type Rectangle } from 'electron';

const MINI = { width: 440, height: 150 };
const isMac = process.platform === 'darwin';

export class WindowManager {
    private win: BrowserWindow | null = null;
    private originalBounds: Rectangle | null = null;
    private mode: 'full' | 'panel' | 'mini' = 'full';

    setWindow(window: BrowserWindow) {
        this.win = window;
        this.mode = 'full';
        this.originalBounds = null;
    }

    private place(bounds: Rectangle, minWidth: number, minHeight: number, onTop: boolean) {
        const win = this.win!;
        // Mac ignores setBounds in full screen, so leave it first.
        if (win.isFullScreen()) {
            win.once('leave-full-screen', () => this.place(bounds, minWidth, minHeight, onTop));
            win.setFullScreen(false);
            return;
        }
        if (win.isMaximized()) win.unmaximize();
        win.setMinimumSize(minWidth, minHeight);
        win.setBounds(bounds, true);
        win.setAlwaysOnTop(onTop, 'floating');
        // Workspaces are a Mac and Linux thing.
        if (process.platform !== 'win32') win.setVisibleOnAllWorkspaces(onTop);
    }

    private workArea() {
        return screen.getDisplayMatching(this.win!.getBounds()).workArea;
    }

    /** The side panel at the left edge, or back to the full window. */
    toggleOverlayMode(enabled: boolean) {
        if (!this.win) return;
        if (enabled) {
            if (this.mode === 'panel') return;
            if (this.mode === 'full') this.originalBounds = this.win.getNormalBounds();
            const area = this.workArea();
            const width = 360;
            this.mode = 'panel';
            this.place({ x: area.x + 10, y: area.y + 10, width, height: area.height - 20 }, 320, 420, true);
        } else if (this.mode !== 'full') {
            const area = this.workArea();
            this.mode = 'full';
            this.place(this.originalBounds ?? { x: area.x, y: area.y, width: Math.min(1280, area.width), height: Math.min(800, area.height) }, 800, 600, false);
        }
    }

    /** The tiny window at the top of the screen. */
    toggleMiniMode(enabled: boolean) {
        if (!this.win) return;
        if (enabled && this.mode !== 'mini') {
            if (this.mode === 'full') this.originalBounds = this.win.getNormalBounds();
            const area = this.workArea();
            this.mode = 'mini';
            if (isMac) this.win.setWindowButtonVisibility(false); // macOS only API
            this.place({ x: Math.round(area.x + (area.width - MINI.width) / 2), y: area.y + 10, ...MINI }, 320, 100, true);
            this.win.setContentSize(MINI.width, MINI.height);
        } else if (!enabled && this.mode === 'mini') {
            if (isMac) this.win.setWindowButtonVisibility(true);
            this.toggleOverlayMode(true);
        }
    }

    setMiniModeHeight(height: number) {
        if (this.win && this.mode === 'mini') this.win.setContentSize(this.win.getContentSize()[0], Math.min(Math.max(Math.round(height), 100), 600));
    }
}

export const windowManager = new WindowManager();

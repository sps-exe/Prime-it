import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/** A real <dialog>: the browser gives Esc, the focus trap and focus return. */
export function Modal({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
    const ref = useRef<HTMLDialogElement>(null);
    useLayoutEffect(() => {
        const dialog = ref.current!;
        dialog.showModal();
        // React's autoFocus runs before the dialog is open, so it does nothing here.
        dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
        return () => dialog.close();
    }, []);
    return createPortal(
        // Events are stopped so that a card behind does not start dragging.
        <dialog
            ref={ref} aria-label={label}
            className="m-auto w-[calc(100%-1.5rem)] max-w-md max-h-[calc(100%-1.5rem)] overflow-y-auto rounded-3xl border border-purple-500/50 bg-[#1a1a20] p-4 text-white shadow-2xl backdrop:bg-black/70"
            onCancel={(e) => { e.preventDefault(); onClose(); }}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }}
        >
            {children}
        </dialog>,
        document.body
    );
}

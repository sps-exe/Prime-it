import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { bridge, invoke } from '../lib/env';

export function UpdateNotification() {
    const [updateReady, setUpdateReady] = useState(false);
    const [show, setShow] = useState(false);

    useEffect(() => {
        const handleUpdateAvailable = () => {
            setShow(true);
        };

        const handleUpdateDownloaded = () => {
            setUpdateReady(true);
            setShow(true);
        };

        bridge?.on('update-available', handleUpdateAvailable);
        bridge?.on('update-downloaded', handleUpdateDownloaded);

        return () => {
            bridge?.off('update-available', handleUpdateAvailable);
            bridge?.off('update-downloaded', handleUpdateDownloaded);
        };
    }, []);

    const installUpdate = () => {
        void invoke('install-update');
    };

    const close = () => {
        setShow(false);
    }

    if (!show) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 50 }}
                className="fixed bottom-6 right-6 z-50 max-w-sm w-full"
            >
                <div className="panel !border-ink shadow-2xl p-4 flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-sun border-2 border-ink flex items-center justify-center shrink-0">
                        <Download className="w-5 h-5 text-ink" />
                    </div>

                    <div className="flex-1">
                        <h4 className="font-bold mb-1">
                            {updateReady ? 'Update Ready' : 'Update Available'}
                        </h4>
                        <p className="text-sm text-mute mb-3">
                            {updateReady
                                ? 'A new version of Prime-it has been downloaded. Restart now to apply.'
                                : 'A new version is being downloaded in the background.'}
                        </p>

                        {updateReady && (
                            <div className="flex gap-2">
                                <button
                                    onClick={installUpdate}
                                    className="btn btn-main"
                                >
                                    Restart & Update
                                </button>
                                <button
                                    onClick={close}
                                    className="btn"
                                >
                                    Later
                                </button>
                            </div>
                        )}

                        {!updateReady && (
                            <button
                                onClick={close}
                                className="text-sm text-mute hover:text-ink underline"
                            >
                                Dismiss
                            </button>
                        )}
                    </div>

                    <button aria-label="Close" onClick={close} className="text-mute hover:text-ink">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </motion.div>
        </AnimatePresence>
    );
}

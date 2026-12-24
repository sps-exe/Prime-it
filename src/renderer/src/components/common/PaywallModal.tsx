import { X, Check, Loader2, CreditCard } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useState } from 'react';
import QRCode from 'react-qr-code';
import { useUserStore } from '../../store/useUserStore';
import { supabase } from '../../lib/supabase';
import { getCheckoutUrl, openCheckout } from '../../services/payment/lemonsqueezy';
import { hasAccounts, isDemo } from '../../lib/env';

interface PaywallModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export const PRICE = 399; // rupees, once
const SUPPORT = 'sps2962007@gmail.com';

export function PaywallModal({ isOpen, onClose }: PaywallModalProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [licenseKey, setLicenseKey] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const user = useUserStore((state) => state.user);

    if (!isOpen) return null;

    const activate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!licenseKey.trim()) return;
        setIsLoading(true);
        setError('');
        try {
            // The server checks who is asking; the app cannot read the keys.
            const { data, error } = await supabase.rpc('claim_license_key', { p_key: licenseKey.trim() });
            if (error) throw error;
            if (data !== true) return setError('That key is wrong or already used.');
            setSuccess(true);
            setTimeout(() => window.location.reload(), 2000);
        } catch (e) {
            console.error('Could not claim key:', e);
            setError('Could not check the key. Are you online?');
        } finally {
            setIsLoading(false);
        }
    };

    const upiId = import.meta.env.VITE_UPI_ID;
    const payee = import.meta.env.VITE_PAYEE_NAME || 'Prime-it';
    const card = getCheckoutUrl();
    const canPay = !isDemo && hasAccounts;

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 bg-black/80" onClick={(e) => e.stopPropagation()}>
            <div role="dialog" aria-label="Prime-it Pro" className="bg-[#1a1a20] w-full max-w-md max-h-full overflow-y-auto rounded-3xl border border-white/10 shadow-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 className="text-2xl font-bold">Prime-it Pro</h2>
                        <p className="text-gray-300">₹{PRICE}, paid once.</p>
                    </div>
                    <button onClick={onClose} className="btn"><X className="w-4 h-4" /> Close</button>
                </div>
                <ul className="space-y-1">
                    {['AI Coach (with your own free Google Gemini key)', 'Reports for all your history (free: last 7 days)', 'Cloud sync and backup'].map((f) => (
                        <li key={f} className="flex gap-2"><Check className="w-5 h-5 shrink-0 text-emerald-400" />{f}</li>
                    ))}
                </ul>

                {success ? (
                    <p role="status" className="rounded-xl bg-emerald-500/15 p-4 text-center font-bold text-emerald-300">Pro is on. Thank you! Restarting…</p>
                ) : !canPay ? (
                    <p className="rounded-xl bg-white/5 p-3 text-sm text-gray-300">
                        {isDemo ? 'This is the demo, so nothing can be bought here.' : 'This copy has no account server, so Pro cannot be bought or switched on in it.'}
                    </p>
                ) : (
                    <>
                        {upiId ? (
                            <div className="flex gap-4 items-center">
                                <div className="bg-white p-2 rounded-xl shrink-0">
                                    <QRCode value={`upi://pay?pa=${upiId}&pn=${encodeURIComponent(payee)}&am=${PRICE}&cu=INR`} size={132} />
                                </div>
                                <ol className="list-decimal list-inside text-sm text-gray-200 space-y-1">
                                    <li>Grown-up: scan and pay ₹{PRICE} with any UPI app.</li>
                                    <li>Email a screenshot of the payment to <span className="font-bold select-all break-all">{SUPPORT}</span> from {user?.email}.</li>
                                    <li>We check it by hand and email you a key.</li>
                                </ol>
                            </div>
                        ) : (
                            <p className="rounded-xl bg-white/5 p-3 text-sm text-gray-300">UPI payment is not set up in this copy. Ask <span className="font-bold select-all">{SUPPORT}</span> for a key.</p>
                        )}
                        {card && (
                            <button className="btn w-full" onClick={() => void openCheckout({ checkoutUrl: card, userEmail: user?.email, userId: user?.id })}>
                                <CreditCard className="w-4 h-4" /> Pay by card (opens your browser)
                            </button>
                        )}
                        <form onSubmit={activate} className="space-y-2">
                            <label className="block text-sm font-bold">
                                Have a key?
                                <input className="field w-full mt-1 font-mono tracking-wider" placeholder="PRO-XXXX-XXXX" value={licenseKey} onChange={(e) => setLicenseKey(e.target.value)} />
                            </label>
                            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
                            <button className="btn btn-main w-full" disabled={isLoading || !licenseKey.trim()}>
                                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Check className="w-4 h-4" /> Turn on Pro</>}
                            </button>
                        </form>
                    </>
                )}
            </div>
        </div>,
        document.body
    );
}

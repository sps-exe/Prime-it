import { X, Check, Loader2, CreditCard } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { burst } from '../../lib/fx';
import QRCode from 'react-qr-code';
import { useUserStore } from '../../store/useUserStore';
import { useTaskStore } from '../../store/useTaskStore';
import { supabase } from '../../lib/supabase';
import { getCheckoutUrl, openCheckout } from '../../services/payment/lemonsqueezy';
import { askPayment } from '../../services/payment/pay';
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

    // 'asking' until the server has answered; 'off' means payments are checked by hand; a number is the paise to pay.
    const [auto, setAuto] = useState<'asking' | 'off' | number>('asking');
    const userId = user?.id;
    const canPay = !isDemo && hasAccounts;

    const turnOn = () => {
        setSuccess(true);
        burst(window.innerWidth / 2, window.innerHeight / 2, 'Pro!', 80);
        useTaskStore.getState().setTier('lifetime');
    };

    useEffect(() => {
        if (!isOpen || !canPay || !userId) return;
        let open = true;
        void askPayment(userId).then((answer) => {
            if (!open) return;
            if (answer?.state === 'active') turnOn();
            else setAuto(answer?.state === 'pay' ? answer.paise : 'off');
        });
        return () => { open = false; };
    }, [isOpen, canPay, userId]);

    // The payment happens in the browser, so keep asking until it has arrived.
    useEffect(() => {
        if (!isOpen || typeof auto !== 'number' || success || !userId) return;
        let open = true;
        const timer = setInterval(() => void askPayment(userId).then((answer) => {
            if (open && answer?.state === 'active') turnOn();
        }), 5000);
        return () => { open = false; clearInterval(timer); };
    }, [isOpen, auto, success, userId]);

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
            turnOn();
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

    return (
        <Modal label="Prime-it Pro" onClose={onClose}>
            <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 className="text-2xl font-bold">Prime-it Pro</h2>
                        <p className="text-mute">₹{PRICE}, paid once.</p>
                    </div>
                    <button onClick={onClose} className="btn"><X className="w-4 h-4" /> Close</button>
                </div>
                <ul className="space-y-1">
                    {['AI Coach (with your own free Google Gemini key)', 'Reports for all your history (free: last 7 days)', 'Cloud sync and backup'].map((f) => (
                        <li key={f} className="flex gap-2"><Check className="w-5 h-5 shrink-0 text-leaf" />{f}</li>
                    ))}
                </ul>

                {success ? (
                    <p role="status" className="rounded-xl bg-green-100 p-4 text-center font-bold text-leaf">Pro is on. Thank you!</p>
                ) : !canPay ? (
                    <p className="rounded-xl bg-ground p-3 text-sm">
                        {isDemo ? 'This is the demo, so nothing can be bought here.' : 'This copy has no account server, so Pro cannot be bought or switched on in it.'}
                    </p>
                ) : (
                    <>
                        {auto === 'asking' ? (
                            <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="w-4 h-4 animate-spin" /> One moment…</p>
                        ) : typeof auto === 'number' && upiId ? (
                            <div className="flex gap-4 items-center max-[460px]:flex-col">
                                <div className="bg-white p-2 rounded-xl shrink-0">
                                    <QRCode value={`upi://pay?pa=${upiId}&pn=${encodeURIComponent(payee)}&am=${(auto / 100).toFixed(2)}&cu=INR`} size={132} />
                                </div>
                                <div className="text-sm space-y-2">
                                    <p>Grown-up: scan and pay exactly</p>
                                    <p className="text-2xl font-bold">₹{(auto / 100).toFixed(2)}</p>
                                    <p role="status" className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin shrink-0" /> Waiting. Pro turns on by itself.</p>
                                    <p className="text-mute">Paid and nothing after a few minutes? Email <span className="font-bold select-all break-all">{SUPPORT}</span>.</p>
                                </div>
                            </div>
                        ) : upiId ? (
                            <div className="flex gap-4 items-center max-[460px]:flex-col">
                                <div className="bg-white p-2 rounded-xl shrink-0">
                                    <QRCode value={`upi://pay?pa=${upiId}&pn=${encodeURIComponent(payee)}&am=${PRICE}&cu=INR`} size={132} />
                                </div>
                                <ol className="list-decimal list-inside text-sm space-y-1">
                                    <li>Grown-up: scan and pay ₹{PRICE} with any UPI app.</li>
                                    <li>Email a screenshot of the payment to <span className="font-bold select-all break-all">{SUPPORT}</span> from {user?.email}.</li>
                                    <li>We check it by hand and email you a key.</li>
                                </ol>
                            </div>
                        ) : (
                            <p className="rounded-xl bg-ground p-3 text-sm">UPI payment is not set up in this copy. Ask <span className="font-bold select-all">{SUPPORT}</span> for a key.</p>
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
                            {error && <p role="alert" className="text-sm text-tomato">{error}</p>}
                            <button className={`btn w-full ${auto === 'off' ? 'btn-main' : ''}`} disabled={isLoading || !licenseKey.trim()}>
                                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Check className="w-4 h-4" /> Turn on Pro</>}
                            </button>
                        </form>
                    </>
                )}
            </div>
        </Modal>
    );
}

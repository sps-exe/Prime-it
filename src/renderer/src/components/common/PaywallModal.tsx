import { X, Check, Loader2, CreditCard, Mail } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '../ui/Modal';
import { burst } from '../../lib/fx';
import QRCode from 'react-qr-code';
import { useUserStore } from '../../store/useUserStore';
import { useTaskStore } from '../../store/useTaskStore';
import { supabase } from '../../lib/supabase';
import { getCheckoutUrl, openCheckout } from '../../services/payment/lemonsqueezy';
import { hasAccounts, isDemo, openExternal } from '../../lib/env';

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
            const { data, error } = await supabase.rpc('claim_license_key', { p_key: licenseKey.replace(/\s/g, '').toUpperCase() });
            if (error) {
                if (/not signed in/i.test(error.message)) return setError('Please sign in again, then type the key.');
                throw error;
            }
            if (data !== true) return setError('That key is wrong or already used.');
            setSuccess(true);
            burst(window.innerWidth / 2, window.innerHeight / 2, 'Pro!', 80);
            useTaskStore.getState().setTier('lifetime');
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
    const mail = `mailto:${SUPPORT}?subject=${encodeURIComponent('Prime-it Pro payment')}&body=${encodeURIComponent(`I paid ₹${PRICE}. My account is ${user?.email}.\n\nThe screenshot of the payment is attached.`)}`;
    const step = (n: number, title: string) => (
        <h3 className="flex items-center gap-2 font-bold"><span className="grid w-8 h-8 shrink-0 place-items-center rounded-full bg-ink text-white">{n}</span>{title}</h3>
    );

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
                    {['AI Coach (with your own free Google Gemini key)', 'Reports for 30 days, a year and all time (free: last 7 days)', 'Cloud sync and backup'].map((f) => (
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
                        <div className="space-y-2">
                            {step(1, `Scan and pay ₹${PRICE}`)}
                            {upiId ? (
                                <div className="mx-auto w-fit rounded-xl border-2 border-ink bg-white p-3">
                                    <QRCode value={`upi://pay?pa=${upiId}&pn=${encodeURIComponent(payee)}&am=${PRICE}&cu=INR&tn=${encodeURIComponent('Prime-it Pro')}`} size={150} />
                                </div>
                            ) : (
                                <p className="rounded-xl bg-ground p-3 text-sm">This copy has no payment code. Write to us and we will tell you how to pay.</p>
                            )}
                            {upiId && <p className="text-center text-sm text-mute">Camera not working? Pay to <span className="font-bold select-all">{upiId}</span></p>}
                        </div>
                        <div className="space-y-2">
                            {step(2, 'Send us a picture of the payment')}
                            <button type="button" className="btn btn-main w-full" onClick={() => openExternal(mail)}><Mail className="w-4 h-4" /> Write the email</button>
                            <p className="text-sm text-mute">Add the screenshot and press send. No email app? Write to <span className="font-bold select-all break-all">{SUPPORT}</span> from {user?.email}.</p>
                        </div>
                        {card && (
                            <button className="btn w-full" onClick={() => void openCheckout({ checkoutUrl: card, userEmail: user?.email, userId: user?.id })}>
                                <CreditCard className="w-4 h-4" /> Pay by card (opens your browser)
                            </button>
                        )}
                        <form onSubmit={activate} className="space-y-2">
                            {step(3, 'We email you a key. Type it here.')}
                            <label className="block text-sm font-bold">
                                Your key
                                <input className="field w-full mt-1 font-mono tracking-wider" placeholder="PRO-XXXX-XXXX-XXXX" value={licenseKey} onChange={(e) => setLicenseKey(e.target.value)} />
                            </label>
                            {error && <p role="alert" className="text-sm text-tomato">{error}</p>}
                            <button className="btn btn-main w-full" disabled={isLoading || !licenseKey.trim()}>
                                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Check className="w-4 h-4" /> Turn on Pro</>}
                            </button>
                        </form>
                    </>
                )}
            </div>
        </Modal>
    );
}

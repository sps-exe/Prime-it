import { supabase } from '../../lib/supabase';

type Answer = { state: 'active' | 'off' } | { state: 'pay'; paise: number };

// Remembers that a payment was started, so Pro also turns on if the app was closed meanwhile.
const STARTED = 'prime-it:payment-started';
export const paymentStarted = (userId?: string) => Boolean(userId) && localStorage.getItem(STARTED) === userId;

/** Asks the server about this account: already paid, which amount to pay, or payments are checked by hand. Null: could not ask. */
export async function askPayment(userId: string): Promise<Answer | null> {
    const { data, error } = await supabase.functions.invoke<Answer>('pay', { body: {} });
    if (error || !data) {
        console.error('Payment check failed:', error);
        return null;
    }
    if (data.state === 'pay') localStorage.setItem(STARTED, userId);
    if (data.state === 'active') localStorage.removeItem(STARTED);
    return data;
}

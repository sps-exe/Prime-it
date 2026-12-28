// Decides what a buyer gets. No Deno or network code here, so `node --test` can run it.
export const AMOUNT = 39900; // paise; the price is set here, never by the app

export interface Link { reference_id: string; status: string; amount: number; currency: string; short_url: string; notes?: { user_id?: string } | null }
export interface Shop {
    find(reference: string): Promise<Link[]>;
    create(reference: string): Promise<Link>;
    plan(): Promise<{ status: string; variant_id: string | null; order_id: string | null } | null>;
    givePro(reference: string): Promise<void>;
}
export type Answer = { state: 'active' } | { state: 'unpaid' } | { state: 'pay'; url: string };

export async function pay(userId: string, checkOnly: boolean, shop: Shop): Promise<Answer> {
    const plan = await shop.plan();
    if (plan?.status === 'active' && plan.variant_id === 'lifetime_license') return { state: 'active' };

    // Razorpay still says "paid" after a refund. The owner marks a refunded plan "revoked"; that payment is used up.
    const refunded = plan?.status === 'revoked' && plan.order_id?.startsWith(`${userId}-`) ? Number(plan.order_id.slice(userId.length + 1)) : 0;

    // References are unique in Razorpay, so a buyer whose link expired moves on to the next one.
    for (let n = refunded + 1; n <= refunded + 9; n++) {
        const reference = `${userId}-${n}`;
        const link = (await shop.find(reference)).find((l) => l.reference_id === reference && l.notes?.user_id === userId);
        if (!link) return checkOnly ? { state: 'unpaid' } : { state: 'pay', url: (await shop.create(reference)).short_url };
        if (link.status === 'paid' && link.amount === AMOUNT && link.currency === 'INR') {
            await shop.givePro(reference);
            return { state: 'active' };
        }
        if (link.status === 'created') return checkOnly ? { state: 'unpaid' } : { state: 'pay', url: link.short_url };
    }
    throw new Error('Too many payment links for one buyer');
}

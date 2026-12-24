// What one LemonSqueezy event changes. Pure, so `node --test` can run it.
export type Change =
    | { kind: 'save' | 'update'; row: Record<string, string | null> }
    | { kind: 'ignore' };

// A cancelled or late subscription is paid for until it expires.
const PAID = ['active', 'on_trial', 'cancelled', 'past_due'];

// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function change(event: string, data: any, variants: string[]): Change {
    const a = data.attributes;
    const item = event === 'order_created' ? a.first_order_item : a;
    const variant = String(item?.variant_id);
    if (!variants.includes(variant)) return { kind: 'ignore' };
    if (event === 'order_created' || event === 'subscription_created') {
        return { kind: 'save', row: { status: 'active', variant_id: variant, customer_id: String(a.customer_id), order_id: String(event === 'order_created' ? data.id : a.order_id), renews_at: a.renews_at ?? null } };
    }
    if (['subscription_updated', 'subscription_cancelled', 'subscription_expired'].includes(event)) {
        return { kind: 'update', row: { status: PAID.includes(a.status) ? 'active' : a.status, renews_at: a.renews_at ?? null } };
    }
    return { kind: 'ignore' };
}

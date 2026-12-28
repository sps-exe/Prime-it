import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AMOUNT, pay, type Link, type Shop } from '../supabase/functions/pay/pay.ts';

const ME = '11111111-1111-1111-1111-111111111111';
const link = (n: number, status: string, more: Partial<Link> = {}): Link =>
    ({ reference_id: `${ME}-${n}`, status, amount: AMOUNT, currency: 'INR', short_url: `https://rzp.io/${n}`, notes: { user_id: ME }, ...more });

function shop(links: Link[], plan: Awaited<ReturnType<Shop['plan']>> = null) {
    const s = {
        given: 0, made: 0,
        find: async () => links, // everything comes back, as if Razorpay ignored the filter
        create: async (reference: string) => { s.made++; const l = link(0, 'created', { reference_id: reference, short_url: 'https://rzp.io/new' }); links.push(l); return l; },
        plan: async () => plan,
        givePro: async () => { s.given++; },
    };
    return s;
}

test('a new buyer gets one link, and asking again reuses it', async () => {
    const s = shop([]);
    assert.deepEqual(await pay(ME, true, s), { state: 'unpaid' });
    assert.equal(s.made, 0);
    assert.deepEqual(await pay(ME, false, s), { state: 'pay', url: 'https://rzp.io/new' });
    assert.deepEqual(await pay(ME, false, s), { state: 'pay', url: 'https://rzp.io/new' });
    assert.equal(s.made, 1);
    assert.equal(s.given, 0);
});

test('Pro turns on only for your own full payment', async () => {
    const paid = shop([link(1, 'paid')]);
    assert.deepEqual(await pay(ME, true, paid), { state: 'active' });
    assert.equal(paid.given, 1);
    for (const l of [link(1, 'paid', { amount: 100 }), link(1, 'paid', { currency: 'USD' }), link(1, 'paid', { notes: { user_id: 'someone-else' } }), link(1, 'paid', { notes: null }), link(1, 'expired')]) {
        const s = shop([l]);
        assert.deepEqual(await pay(ME, true, s), { state: 'unpaid' });
        assert.equal(s.given, 0);
    }
});

test('an expired link is replaced, and a refunded buyer can only get Pro by paying again', async () => {
    assert.deepEqual(await pay(ME, false, shop([link(1, 'expired')])), { state: 'pay', url: 'https://rzp.io/new' });
    const revoked = { status: 'revoked', variant_id: 'lifetime_license', order_id: `${ME}-1` };
    const s = shop([link(1, 'paid')], revoked);
    assert.deepEqual(await pay(ME, true, s), { state: 'unpaid' });
    assert.equal(s.given, 0);
});

test('a refunded buyer who pays again gets Pro', async () => {
    const s = shop([link(1, 'paid'), link(2, 'paid')], { status: 'revoked', variant_id: 'lifetime_license', order_id: `${ME}-1` });
    assert.deepEqual(await pay(ME, true, s), { state: 'active' });
    assert.equal(s.given, 1);
});

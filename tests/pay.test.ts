import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readCredit } from '../supabase/functions/pay/pay.ts';

test('money received is read from common bank messages', () => {
    for (const sms of [
        'Dear UPI user A/C X1234 credited by 398.37 on date 28Dec26 trf from ASHA Ref No 612345678901 -SBI',
        'Your A/c XX12 is credited with Rs.398.37 on 28-12-26. UPI Ref 612345678901',
        'Received Rs 398.37 in your account from a@okaxis. UPI:612345678901',
        'INR 398.37 credited to A/c no. XX99 UPI/P2A/612345678901/ASHA',
    ]) assert.deepEqual(readCredit(sms), { paise: 39837, ref: '612345678901' }, sms);
});

test('other messages are ignored', () => {
    for (const sms of [
        'A/C X1234 debited by 398.37 Ref No 612345678901, credited to SHOP',
        'You have received a collect request of Rs 398.37. Ref 612345678901',
        '612345678901 is your OTP for Rs 398.37 to be credited',
        'Rs 398.37 credited. No reference here',
        'Hello',
    ]) assert.equal(readCredit(sms), null, sms);
});

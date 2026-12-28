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
        'Hello',
    ]) assert.equal(readCredit(sms), null, sms);
});

test('Google Pay notifications have no reference, so one amount counts once in ten minutes', () => {
    for (const note of ['Asha paid you ₹398.37', '₹398.37 received from Asha', 'Asha paid you ₹398.37 Tap to view'])
        assert.deepEqual(readCredit(note, 1_200_000), { paise: 39837, ref: 'note-39837-2' }, note);
    assert.equal(readCredit('You paid ₹398.37 to Asha'), null);
});

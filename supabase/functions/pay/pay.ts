// Reads a "money received" message: a bank SMS or a Google Pay notification. No Deno or network code here, so `node --test` can run it.
export function readCredit(sms: string, now = Date.now()): { paise: number; ref: string } | null {
    if (!/credited|received|paid you/i.test(sms) || /debited|request|otp/i.test(sms)) return null;
    const amount = /(?:rs\.?|inr|₹|credited (?:by|with))\s*:?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i.exec(sms);
    const ref = /(?<!\d)\d{12}(?!\d)/.exec(sms);
    if (!amount) return null;
    const paise = Math.round(Number(amount[1].replace(/,/g, '')) * 100);
    // A notification has no bank reference, so the same amount counts once in ten minutes.
    return { paise, ref: ref ? ref[0] : `note-${paise}-${Math.floor(now / 600000)}` };
}

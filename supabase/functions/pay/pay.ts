// Reads a bank's "money received" SMS. No Deno or network code here, so `node --test` can run it.
export function readCredit(sms: string): { paise: number; ref: string } | null {
    if (!/credited|received/i.test(sms) || /debited|request|otp/i.test(sms)) return null;
    const amount = /(?:rs\.?|inr|₹|credited (?:by|with))\s*:?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i.exec(sms);
    const ref = /(?<!\d)\d{12}(?!\d)/.exec(sms);
    if (!amount || !ref) return null;
    return { paise: Math.round(Number(amount[1].replace(/,/g, '')) * 100), ref: ref[0] };
}

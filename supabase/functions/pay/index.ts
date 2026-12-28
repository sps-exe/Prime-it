import { createClient } from "npm:@supabase/supabase-js@2"
import { readCredit } from "./pay.ts"

const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "")

const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Content-Type": "application/json",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

async function ask<T>(query: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
    const { data, error } = await query;
    if (error) throw error;
    return data;
}

Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response(null, { headers });
    if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
    try {
        const phone = await ask(db.from("upi_phone").select("key, last_seen").single());

        // The owner's phone forwarding a payment message: the secret is in the address, the message is the body.
        const key = new URL(req.url).searchParams.get("key");
        if (key !== null) {
            if (key !== phone.key) return reply({ error: "Wrong key" }, 401);
            const credit = readCredit((await req.text()).slice(0, 2000));
            // Automatic payment switches on only after a message that could really be read.
            if (credit) await ask(db.from("upi_phone").update({ last_seen: new Date().toISOString() }).eq("id", true));
            const matched = credit ? await ask(db.rpc("upi_paid", { p_ref: credit.ref, p_paise: credit.paise })) : false;
            return reply({ read: credit !== null, matched });
        }

        // The buyer is whoever the token belongs to, never a name sent by the app.
        const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
        const { data: { user } } = await db.auth.getUser(token);
        if (!user) return reply({ error: "Sign in first" }, 401);
        const plan = await ask(db.from("subscriptions").select("status, variant_id").eq("id", user.id).maybeSingle());
        if (plan?.status === "active" && plan.variant_id === "lifetime_license") return reply({ state: "active" });
        // Until a phone has sent its first message, nothing could confirm a payment.
        if (!phone.last_seen) return reply({ state: "off" });
        return reply({ state: "pay", paise: await ask(db.rpc("upi_order", { p_user: user.id })) });
    } catch (error) {
        console.error(error);
        return reply({ error: "Payment check failed" }, 500);
    }
});

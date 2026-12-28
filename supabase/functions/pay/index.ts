import { createClient } from "npm:@supabase/supabase-js@2"
import { AMOUNT, pay, type Link } from "./pay.ts"

const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "")

const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Content-Type": "application/json",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

async function razorpay(path: string, body?: unknown) {
    const res = await fetch(`https://api.razorpay.com/v1/payment_links${path}`, {
        method: body ? "POST" : "GET",
        headers: {
            "Authorization": "Basic " + btoa(`${Deno.env.get("RAZORPAY_KEY_ID")}:${Deno.env.get("RAZORPAY_KEY_SECRET")}`),
            "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`Razorpay answered ${res.status}: ${await res.text()}`);
    return await res.json();
}

Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response(null, { headers });
    if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
    try {
        // The buyer is whoever the token belongs to, never a name sent by the app.
        const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
        const { data: { user } } = await db.auth.getUser(token);
        if (!user) return reply({ error: "Sign in first" }, 401);
        if (!Deno.env.get("RAZORPAY_KEY_ID") || !Deno.env.get("RAZORPAY_KEY_SECRET")) return reply({ state: "off" });

        const { check } = await req.json().catch(() => ({}));
        return reply(await pay(user.id, check === true, {
            find: async (reference) => (await razorpay(`?reference_id=${encodeURIComponent(reference)}`)).payment_links as Link[],
            create: (reference) => razorpay("", {
                amount: AMOUNT, currency: "INR", reference_id: reference,
                description: "Prime-it Pro, paid once", notes: { user_id: user.id },
            }),
            plan: async () => {
                const { data, error } = await db.from("subscriptions").select("status, variant_id, order_id").eq("id", user.id).maybeSingle();
                if (error) throw error;
                return data;
            },
            givePro: async (reference) => {
                const { error } = await db.from("subscriptions").upsert({
                    id: user.id, status: "active", variant_id: "lifetime_license", order_id: reference, renews_at: null, updated_at: new Date().toISOString(),
                });
                if (error) throw error;
            },
        }));
    } catch (error) {
        console.error(error);
        return reply({ error: "Payment check failed" }, 500);
    }
});

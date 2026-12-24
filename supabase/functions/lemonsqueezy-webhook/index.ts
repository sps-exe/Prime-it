import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { change } from "./event.ts"

const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
)

Deno.serve(async (req) => {
    try {
        if (req.method !== "POST") {
            return new Response("Method not allowed", { status: 405 });
        }

        const secret = Deno.env.get("LEMONSQUEEZY_WEBHOOK_SECRET");
        if (!secret) {
            console.error("LEMONSQUEEZY_WEBHOOK_SECRET not set");
            return new Response("Server misconfiguration", { status: 500 });
        }

        const signature = req.headers.get("x-signature");
        if (!signature) {
            return new Response("No signature", { status: 401 });
        }

        // Clone the request to read body text for verification AND json for processing
        const clonedReq = req.clone();
        const bodyText = await clonedReq.text();

        // Verify Signature
        const encoder = new TextEncoder();
        const key = await crypto.subtle.importKey(
            "raw",
            encoder.encode(secret),
            { name: "HMAC", hash: "SHA-256" },
            false,
            ["verify"]
        );

        const verified = await crypto.subtle.verify(
            "HMAC",
            key,
            hexToUint8Array(signature),
            encoder.encode(bodyText)
        );

        if (!verified) {
            console.error("Invalid signature");
            return new Response("Invalid signature", { status: 401 });
        }

        console.log("Signature verified successfully");

        // Parse JSON from the original request (or the verified text)
        const payload = JSON.parse(bodyText);
        const eventName = payload.meta.event_name;
        const body = payload.data;

        // We expect 'custom_data' to contain the user_id from our frontend checkout
        const userId = payload.meta.custom_data?.user_id;

        if (!userId) {
            console.error("No user_id found in custom_data");
            return new Response("No user_id", { status: 400 });
        }

        console.log(`Received event: ${eventName} for user: ${userId}`);

        // Only our own products count: set LEMONSQUEEZY_VARIANT_IDS to their ids, comma separated.
        const variants = (Deno.env.get("LEMONSQUEEZY_VARIANT_IDS") ?? "").split(",").map((v) => v.trim()).filter(Boolean);
        if (!variants.length) {
            console.error("LEMONSQUEEZY_VARIANT_IDS not set");
            return new Response("Server misconfiguration", { status: 500 });
        }

        const result = change(eventName, body, variants);
        if (result.kind !== 'ignore') {
            // A lifetime licence is never changed by a subscription.
            const { data: have, error: readError } = await supabase.from('subscriptions').select('variant_id').eq('id', userId).maybeSingle();
            if (readError) throw readError;
            if (have?.variant_id !== 'lifetime_license') {
                const { error } = result.kind === 'save'
                    ? await supabase.from('subscriptions').upsert({ id: userId, ...result.row })
                    : await supabase.from('subscriptions').update(result.row).eq('id', userId);
                if (error) throw error;
            }
        }

        return new Response(JSON.stringify({ received: true }), {
            headers: { "Content-Type": "application/json" }
        });

    } catch (error) {
        console.error(error);
        return new Response(JSON.stringify({ error: error.message }), { status: 500 });
    }
})

// Helper to convert hex string to Uint8Array for crypto.verify
function hexToUint8Array(hexString: string) {
    return new Uint8Array(hexString.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
}

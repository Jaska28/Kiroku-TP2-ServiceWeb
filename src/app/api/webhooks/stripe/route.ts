import { stripe } from "@/lib/stripe";

export async function POST(request: Request) {
    // From Stripe when he sends his signature in HTTP header
    const signature = request.headers.get("stripe-signature");
    if (!signature) {
        return new Response("Signature Stripe manquante", {status: 400});
    }

    // Verify webhooks
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if(!webhookSecret) {
        return new Response("Webhook Stripe non configuré", {status:500});
    }

    // We read the original text to conserve exactly what Strip has signed
    const body = await request.text();

    let event;
    try {
        event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    } catch {
        return new Response("Webhook Stripe invalide", {status: 400});
    }

    console.info("Événement Stripe vérifié", event.id, event.type);

    return Response.json({ received: true });
}
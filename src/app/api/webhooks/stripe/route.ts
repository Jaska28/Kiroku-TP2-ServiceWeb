import { HttpStatus } from "@/src/lib/http-status";
import { stripe } from "@/src/lib/stripe";

export async function POST(request: Request) {
    // Read the signature Stripe sent in the request header.
    const signature = request.headers.get("stripe-signature");
    if (!signature) {
        return new Response("Signature Stripe manquante", { status: HttpStatus.BAD_REQUEST });
    }

    // The webhook signing secret is required to verify the signature.
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
        return new Response("Webhook Stripe non configuré", { status: HttpStatus.INTERNAL_SERVER_ERROR });
    }

    // Read the original request body so it matches what Stripe signed.
    const body = await request.text();

    let event;
    try {
        event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    } catch {
        return new Response("Webhook Stripe invalide", { status: HttpStatus.BAD_REQUEST });
    }

    console.info("Événement Stripe vérifié", event.id, event.type);

    return Response.json({ received: true }, { status: HttpStatus.OK });
}

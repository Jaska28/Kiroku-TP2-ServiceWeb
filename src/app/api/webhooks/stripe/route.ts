import {HttpStatus} from "@/src/lib/http-status";
import {stripe} from "@/src/lib/stripe";
import {Prisma} from "@/generated/prisma/client";
import prisma from "@/src/lib/prisma";
import {PrismaErrorCode} from "@/src/lib/prisma-error-code";

export async function POST(request: Request) {
    // Read the signature Stripe sent in the request header.
    const signature = request.headers.get("stripe-signature");
    if (!signature) {
        return new Response("Signature Stripe manquante", {status: HttpStatus.BAD_REQUEST});
    }

    // The webhook signing secret is required to verify the signature.
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
        return new Response("Webhook Stripe non configuré", {status: HttpStatus.INTERNAL_SERVER_ERROR});
    }

    // Read the original request body so it matches what Stripe signed.
    const body = await request.text();

    let event;
    try {
        event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    } catch {
        return new Response("Webhook Stripe invalide", {status: HttpStatus.BAD_REQUEST});
    }

    try {
        await prisma.$transaction(async (tx) => {
            // Record the event before applying any order changes
            await tx.webhookEvent.create({
                data: {
                    id: event.id,
                    type: event.type,
                },
            });

            // Apply order changes here using the same transaction
        });
    } catch (error) {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === PrismaErrorCode.UNIQUE_CONSTRAINT_VIOLATION
        ) {
            return Response.json(
                {received: true, duplicate: true},
                {status: HttpStatus.OK},
            );
        }

        console.error("Failed to record Stripe event", event.id, error);
        return new Response("Échec du traitement du webhook", {
            status: HttpStatus.INTERNAL_SERVER_ERROR,
        });
    }

    console.info("Événement Stripe vérifié", event.id, event.type);

    return Response.json({received: true}, {status: HttpStatus.OK});
}

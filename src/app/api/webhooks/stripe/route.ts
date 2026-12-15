import {HttpStatus} from "@/src/lib/http-status";
import {stripe} from "@/src/lib/stripe";
import {env} from "@/src/lib/env";
import {Prisma} from "@/generated/prisma/client";
import prisma from "@/src/lib/prisma";
import {PrismaErrorCode} from "@/src/lib/prisma-error-code";

class DuplicateWebhookEventError extends Error {}

export async function POST(request: Request) {
    // Read the signature Stripe sent in the request header.
    const signature = request.headers.get("stripe-signature");
    if (!signature) {
        return new Response("Signature Stripe manquante", {status: HttpStatus.BAD_REQUEST});
    }

    // The webhook signing secret is required to verify the signature.
    const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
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
            // Record the event before applying any order changes.
            try {
                await tx.webhookEvent.create({
                    data: {
                        id: event.id,
                        type: event.type,
                    },
                });
            } catch (error) {
                if (
                    error instanceof Prisma.PrismaClientKnownRequestError &&
                    error.code === PrismaErrorCode.UNIQUE_CONSTRAINT_VIOLATION
                ) {
                    throw new DuplicateWebhookEventError();
                }
                throw error;
            }

            // Update the order status based on the Stripe event type.
            switch (event.type) {
                case "checkout.session.completed": {
                    const session = event.data.object;
                    const paymentIntent = session.payment_intent;
                    const paymentIntentId =
                        typeof paymentIntent === "string" ? paymentIntent : paymentIntent?.id;

                    if (
                        session.payment_status !== "paid" ||
                        session.amount_total == null ||
                        !session.currency ||
                        !paymentIntentId
                    ) {
                        break;
                    }

                    // Match the session, amount, and currency before marking the order as paid.
                    await tx.order.updateMany({
                        where: {
                            stripeCheckoutSessionId: session.id,
                            status: "PENDING",
                            totalCents: session.amount_total,
                            currency: session.currency,
                        },
                        data: {
                            status: "PAID",
                            stripePaymentIntentId: paymentIntentId,
                            paidAt: new Date(event.created * 1000),
                        },
                    });
                    break;
                }
                // Close the order if the checkout session has expired.
                case "checkout.session.expired":
                    // Expire only an order that is still pending.
                    await tx.order.updateMany({
                        where: {
                            stripeCheckoutSessionId: event.data.object.id,
                            status: "PENDING",
                        },
                        data: {status: "EXPIRED"},
                    });
                    break;
                case "refund.created":
                case "refund.updated": {
                    const refund = event.data.object;
                    const paymentIntent = refund.payment_intent;
                    const paymentIntentId =
                        typeof paymentIntent === "string" ? paymentIntent : paymentIntent?.id;

                    if (refund.status !== "succeeded" || !paymentIntentId) {
                        break;
                    }

                    const order = await tx.order.findUnique({
                        where: {stripePaymentIntentId: paymentIntentId},
                        select: {orderId: true},
                    });

                    if (!order) {
                        break;
                    }

                    // Update only a paid order whose full amount and currency match.
                    const updated = await tx.order.updateMany({
                        where: {
                            orderId: order.orderId,
                            status: "PAID",
                            totalCents: refund.amount,
                            currency: refund.currency,
                        },
                        data: {status: "REFUNDED"},
                    });

                    if (updated.count === 1) {
                        await tx.refund.create({
                            data: {
                                orderId: order.orderId,
                                stripeRefundId: refund.id,
                                amountCents: refund.amount,
                                refundedAt: new Date(event.created * 1000),
                            },
                        });
                    }

                    break;
                }
            }
        });
    } catch (error) {
        if (error instanceof DuplicateWebhookEventError) {
            return Response.json(
                {received: true, duplicate: true},
                {status: HttpStatus.OK},
            );
        }

        console.error("Failed to process Stripe event", event.id, error);
        return new Response("Échec du traitement du webhook", {
            status: HttpStatus.INTERNAL_SERVER_ERROR,
        });
    }

    console.info("Événement Stripe vérifié", event.id, event.type);

    return Response.json({received: true}, {status: HttpStatus.OK});
}

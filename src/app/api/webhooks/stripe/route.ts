import {HttpStatus} from "@/src/lib/http-status";
import {stripe} from "@/src/lib/stripe";
import {env} from "@/src/lib/env";
import {Prisma} from "@/generated/prisma/client";
import prisma from "@/src/lib/prisma";
import {PrismaErrorCode} from "@/src/lib/prisma-error-code";
// Thrown when this Stripe event id was already processed (replayed delivery).
class DuplicateWebhookEventError extends Error {
}

export async function POST(request: Request) {
    // Read the signature Stripe sent in the request header.
    const signature = request.headers.get("stripe-signature");
    if (!signature) {
        return new Response("Signature Stripe manquante", {status: HttpStatus.BAD_REQUEST});
    }

    // The webhook signing secret is required to verify the signature.
    const webhookSecret = env.STRIPE_WEBHOOK_SECRET;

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
            // Idempotency: event.id is the primary key of WebhookEvent, so a replayed
            // event fails here with a unique-constraint violation and changes nothing.
            try {
                await tx.webhookEvent.create({
                    data: {
                        id: event.id,
                        type: event.type,
                    },
                });
            } catch (error) {
                // Unique violation means Stripe re-sent an event we already handled.
                if (
                    error instanceof Prisma.PrismaClientKnownRequestError &&
                    error.code === PrismaErrorCode.UNIQUE_CONSTRAINT_VIOLATION
                ) {
                    throw new DuplicateWebhookEventError();
                }
                // Any other database error is unexpected: rethrow so the transaction rolls back.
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
                            // Only PENDING orders can become PAID, so a replay cannot pay twice.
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
                // Cancel the order if the checkout session has expired.
                case "checkout.session.expired":
                    // Only a still-pending order is canceled, so replays are no-ops.
                    // There is no stock to release: editions are digital and unlimited.
                    await tx.order.updateMany({
                        where: {
                            stripeCheckoutSessionId: event.data.object.id,
                            status: "PENDING",
                        },
                        data: {status: "CANCELED"},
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
        // Already processed: reply 200 so Stripe stops retrying.
        if (error instanceof DuplicateWebhookEventError) {
            return Response.json(
                {received: true, duplicate: true},
                {status: HttpStatus.OK},
            );
        }

        // Rollback also removed the WebhookEvent row; 500 makes Stripe retry later
        console.error("Failed to process Stripe event", event.id, error);
        return new Response("Échec du traitement du webhook", {
            status: HttpStatus.INTERNAL_SERVER_ERROR,
        });
    }

    console.info("Événement Stripe vérifié", event.id, event.type);

    return Response.json({received: true}, {status: HttpStatus.OK});
}

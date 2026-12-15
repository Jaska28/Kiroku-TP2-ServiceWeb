import "server-only";
import {OrderStatus} from "@/generated/prisma/enums";
import prisma from "@/src/lib/prisma";
import {stripe} from "@/src/lib/stripe";

/**
 * Cancels a pending order owned by the given Clerk user.
 * The Stripe session is expired first so it cannot be paid after the cancellation.
 */
export async function cancelPendingOrder(orderId: string, clerkId: string) {
    const order = await prisma.order.findFirst({
        where: {orderId, status: OrderStatus.PENDING, user: {clerkId}},
        select: {stripeCheckoutSessionId: true},
    });

    if (!order) {
        return;
    }

    if (order.stripeCheckoutSessionId) {
        try {
            await stripe.checkout.sessions.expire(order.stripeCheckoutSessionId);
        } catch (error) {
            // Stripe refuses to expire a session that is already completed or expired:
            // the webhook will then settle the order, so we leave it untouched.
            console.error("Stripe session expire failed", orderId, error);
            return;
        }
    }

    await prisma.order.updateMany({
        where: {orderId, status: OrderStatus.PENDING, user: {clerkId}},
        // Same final status as the webhook's checkout.session.expired handling.
        // No stock to release in this project.
        data: {status: OrderStatus.CANCELED},
    });
}

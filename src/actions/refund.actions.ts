"use server";

import {auth} from "@clerk/nextjs/server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import { OrderStatus, Role } from "@/generated/prisma/enums";
import { syncUser } from "@/src/actions/user.actions";
import prisma from "@/src/lib/prisma";
import { stripe } from "@/src/lib/stripe";
import {getRefundWindow, REFUND_WINDOW_MS} from "@/src/lib/refund-window";

const ORDER_ID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function requestRefund(formData: FormData) {
    const {userId} = await auth();
    if (!userId) {
        throw new Error("Connecte-toi pour demander un remboursement.");
    }

    const orderId = formData.get("orderId");
    if (typeof orderId !== "string" || !ORDER_ID_PATTERN.test(orderId)) {
        throw new Error("L’identifiant de commande est invalide.");
    }

    const {now: requestedAt, cutoff} = getRefundWindow();
    // Check ownership and eligibility in the same write that records the request.
    await prisma.order.updateMany({
        where: {
            orderId,
            user: {clerkId: userId},
            status: OrderStatus.PAID,
            stripePaymentIntentId: {not: null},
            paidAt: {gt: cutoff, lte: requestedAt},
            refundRequestedAt: null,
        },
        data: {refundRequestedAt: requestedAt},
    });

    revalidatePath("/purchases");
    revalidatePath("/purchases/refunds");
}

export async function refundOrder(_previousState: {error: string}, formData: FormData) {
    const user = await syncUser();

    if (user.role !== Role.ADMIN) {
        return {error: "Ce compte ne peut pas effectuer de remboursement."};
    }

    const orderId = formData.get("orderId");
    if (typeof orderId !== "string" || !ORDER_ID_PATTERN.test(orderId)) {
        return {error: "L’identifiant de commande est invalide."};
    }

    const order = await prisma.order.findUnique({
        where: { orderId },
    });

    if (
        !order ||
        order.status !== OrderStatus.PAID ||
        !order.paidAt ||
        !order.stripePaymentIntentId
    ) {
        return {error: "Cette commande n’est pas admissible au remboursement."};
    }

    const eligibilityDate = order.refundRequestedAt ?? new Date();
    if (eligibilityDate >= new Date(order.paidAt.getTime() + REFUND_WINDOW_MS)) {
        return {error: "Le délai de remboursement de 14 jours est dépassé."};
    }

    let refundId: string;
    try {
        const {data: refunds} = await stripe.refunds.list({
            payment_intent: order.stripePaymentIntentId,
        });
        // Reuse a full refund that Stripe has already accepted for this payment.
        const existing = refunds.find((refund) =>
            refund.amount === order.totalCents && refund.currency === order.currency &&
            (refund.status === "succeeded" || refund.status === "pending" ||
                refund.status === "requires_action"),
        );
        const refund = existing ?? await stripe.refunds.create(
            {
                payment_intent: order.stripePaymentIntentId,
                amount: order.totalCents,
                reason: "requested_by_customer",
            },
            {idempotencyKey: `refund-${order.orderId}`},
        );

        if (refund.status === "failed" || refund.status === "canceled") {
            return {error: "Stripe n’a pas pu effectuer le remboursement."};
        }
        refundId = refund.id;
    } catch (error) {
        console.error("Stripe refund request failed", orderId, error);
        return {error: "Impossible de vérifier le résultat auprès de Stripe. Réessaie dans un instant."};
    }

    revalidatePath("/purchases");
    revalidatePath("/purchases/refunds");
    redirect(`/purchases/refunds/result?refund_id=${encodeURIComponent(refundId)}`);
}

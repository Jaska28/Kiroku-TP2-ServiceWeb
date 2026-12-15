"use server";

import { redirect } from "next/navigation";
import { OrderStatus } from "@/generated/prisma/enums";
import { syncUser } from "@/src/actions/user.actions";
import { createCheckoutSession } from "@/src/lib/paiments";
import prisma from "@/src/lib/prisma";
import {calculateOrderTotals, sumCents} from "@/src/lib/taxes";
import {clearCart, getCartProductIdsForCheckout} from "@/src/lib/cart";
import {env} from "@/src/lib/env";

export async function startCheckout() {
    const user = await syncUser();
    const appUrl = env.NEXT_PUBLIC_APP_URL;

    // Get cart product IDs for checkout
    const productIds = new Set(await getCartProductIdsForCheckout(user.userId));
    if (productIds.size === 0) {
        throw new Error("Ton panier est vide.");
    }

    // Read prices from the database and snapshot them in the order.
    const products = await prisma.product.findMany({
        where: { productId: { in: [...productIds] } },
        select: { productId: true, name: true, priceCents: true },
    });

    // Double check that products in the cart exist in the database.
    if (products.length !== productIds.size) {
        throw new Error("Un produit du panier est introuvable.");
    }

    const { subtotalCents, gstCents, qstCents, totalCents } = calculateOrderTotals(
        sumCents(products.map((product) => product.priceCents)),
    );

    const order = await prisma.order.create({
        data: {
            userId: user.userId,
            status: OrderStatus.PENDING,
            currency: "cad",
            subtotalCents,
            gstCents,
            qstCents,
            totalCents,
            items: {
                create: products.map((product) => ({
                    productId: product.productId,
                    productName: product.name,
                    unitPriceCents: product.priceCents,
                })),
            },
        },
        include: { items: true },
    });

    let session: Awaited<ReturnType<typeof createCheckoutSession>>;
    try {
        session = await createCheckoutSession(order, appUrl);
    } catch (error) {
        // Cancel the pending order if Checkout could not be created.
        await prisma.order.updateMany({
            where: { orderId: order.orderId, status: OrderStatus.PENDING },
            data: { status: OrderStatus.CANCELED },
        });

        throw error;
    }

    await prisma.order.update({
        where: { orderId: order.orderId },
        data: { stripeCheckoutSessionId: session.id },
    });

    await clearCart(user.userId);

    redirect(session.url);
}

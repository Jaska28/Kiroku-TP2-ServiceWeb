"use server";

import { redirect } from "next/navigation";
import { OrderStatus } from "@/generated/prisma/enums";
import { syncUser } from "@/src/actions/user.actions";
import { createCheckoutSession } from "@/src/lib/paiments";
import prisma from "@/src/lib/prisma";

const PRODUCT_ID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function startCheckout(formData: FormData) {
    const user = await syncUser();
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;

    if (!appUrl) {
        throw new Error("L’adresse de l’application est manquante.");
    }

    const productIds = new Set<string>();

    for (const value of formData.getAll("productId")) {
        if (typeof value !== "string" || !PRODUCT_ID_PATTERN.test(value)) {
            throw new Error("Le panier contient un identifiant de produit invalide.");
        }

        productIds.add(value.toLowerCase());
    }

    if (productIds.size === 0) {
        throw new Error("Le panier est vide.");
    }

    // Read prices from the database and snapshot them in the order.
    const products = await prisma.product.findMany({
        where: { productId: { in: [...productIds] } },
        select: { productId: true, name: true, priceCents: true },
    });

    if (products.length !== productIds.size) {
        throw new Error("Un produit du panier est introuvable.");
    }

    const subtotalCents = products.reduce(
        (total, product) => total + product.priceCents,
        0,
    );

    // Round each tax separately, in cents.
    const gstCents = Math.round((subtotalCents * 5) / 100);
    const qstCents = Math.round((subtotalCents * 9975) / 100_000);

    const order = await prisma.order.create({
        data: {
            userId: user.userId,
            status: OrderStatus.PENDING,
            currency: "cad",
            subtotalCents,
            gstCents,
            qstCents,
            totalCents: subtotalCents + gstCents + qstCents,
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

    redirect(session.url);
}
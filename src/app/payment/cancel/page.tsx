import Link from "next/link";
import {Suspense} from "react";
import {auth} from "@clerk/nextjs/server";
import {cancelPendingOrder} from "@/src/lib/cancel-order";
import {schemaUuid} from "@/src/lib/validation/commun";

type PaymentCancelProps = {
    searchParams: Promise<{ order_id?: string | string[] }>;
};

export default async function PaymentCancel({searchParams}: PaymentCancelProps) {
    const orderId = schemaUuid.safeParse((await searchParams).order_id);

    return (
        <main>
            <h1>Paiement interrompu</h1>
            <Suspense fallback={null}>
                <CancelPendingOrder orderId={orderId.data} />
            </Suspense>
            <p>Vous avez quitté Stripe Checkout.</p>
            <Link href="/cart">Retour au panier</Link>
        </main>
    );
}

// Only the signed-in owner can cancel their own pending order.
async function CancelPendingOrder({orderId}: {orderId?: string}) {
    const {userId} = await auth();

    if (orderId && userId) {
        const expiresAt = await cancelPendingOrder(orderId, userId);
        if (expiresAt) {
            return (
                <p>
                    Votre réservation a pris fin le{" "}
                    {new Intl.DateTimeFormat("fr-CA", {
                        dateStyle: "long",
                        timeStyle: "short",
                        timeZone: "America/Montreal",
                    }).format(expiresAt)}{" "}
                    (heure de Montréal).
                </p>
            );
        }
    }

    return null;
}

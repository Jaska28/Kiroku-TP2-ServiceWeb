import Link from "next/link";
import {Suspense} from "react";
import {auth} from "@clerk/nextjs/server";
import prisma from "@/src/lib/prisma";
import {schemaCheckoutSessionId} from "@/src/lib/validation/stripe";
import {PendingPaymentStatus} from "./PendingPaymentStatus";

const orderMessages = {
    PAID: "Votre paiement est confirmé.",
    EXPIRED: "Cette session de paiement a expiré.",
    REFUNDED: "Cette commande a été remboursée.",
    CANCELED: "Cette commande a été annulée.",
};

type PaymentSuccessProps = {
    searchParams: Promise<{ session_id?: string | string[] }>;
};

export default async function PaymentSuccess({ searchParams }: PaymentSuccessProps) {
    const session = schemaCheckoutSessionId.safeParse((await searchParams).session_id);
    return (
        <section className="mx-auto max-w-2xl space-y-5 px-6 py-10">
            <h1 className="text-3xl font-bold">État du paiement</h1>
            <Suspense fallback={<p>Chargement de l’état du paiement…</p>}>
                <PaymentStatus sessionId={session.data} />
            </Suspense>
            <Link href="/catalog" className="btn btn-outline">Retour au catalogue</Link>
        </section>
    );
}

async function PaymentStatus({sessionId}: {sessionId?: string}) {
    const {userId} = await auth();

    let message = "Impossible de retrouver cette commande.";

    if (!userId) {
        message = "Connectez-vous pour consulter votre commande.";
    } else if (sessionId) {
        // Only show orders owned by the signed-in user.
        const order = await prisma.order.findFirst({
            where: {
                stripeCheckoutSessionId: sessionId,
                user: {clerkId: userId},
            },
            select: { status: true },
        });

        if (order?.status === "PENDING") {
            return <PendingPaymentStatus key={sessionId} />;
        }

        if (order) {
            message = orderMessages[order.status];
        }
    }

    return <p>{message}</p>;
}

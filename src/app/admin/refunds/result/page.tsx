import {auth} from "@clerk/nextjs/server";
import Link from "next/link";
import {Suspense} from "react";
import {Role} from "@/generated/prisma/enums";
import prisma from "@/src/lib/prisma";
import {stripe} from "@/src/lib/stripe";
import {schemaStripeRefundId} from "@/src/lib/validation/stripe";

type Props = {
    searchParams: Promise<{refund_id?: string | string[]}>;
};

export default async function RefundResultPage({searchParams}: Props) {
    const refund = schemaStripeRefundId.safeParse((await searchParams).refund_id);
    return (
        <section className="mx-auto max-w-2xl space-y-5 px-6 py-10">
            <h1 className="text-3xl font-bold">État du remboursement</h1>
            <Suspense fallback={<p>Vérification auprès de Stripe…</p>}>
                <RefundResult refundId={refund.data} />
            </Suspense>
            <Link href="/purchases" className="btn btn-primary">Retour à mes achats</Link>
        </section>
    );
}

async function RefundResult({refundId}: {refundId?: string}) {
    const {userId} = await auth();
    const user = userId && await prisma.user.findUnique({
        where: {clerkId: userId},
        select: {role: true},
    });
    if (!user || user.role !== Role.ADMIN) {
        return <p>Cette page est réservée au soutien.</p>;
    }
    if (!refundId) {
        return <p>Impossible de retrouver ce remboursement.</p>;
    }

    let refund;
    try {
        refund = await stripe.refunds.retrieve(refundId);
    } catch (error) {
        console.error("Unable to retrieve Stripe refund", refundId, error);
        return <p>Impossible de vérifier l’état du remboursement pour le moment.</p>;
    }

    if (refund.status === "succeeded") {
        const amount = new Intl.NumberFormat("fr-CA", {
            style: "currency",
            currency: refund.currency,
        }).format(refund.amount / 100);
        return <p>Stripe a confirmé le remboursement de {amount}.</p>;
    }
    if (refund.status === "failed" || refund.status === "canceled") {
        return <p>Stripe n’a pas effectué le remboursement.</p>;
    }
    if (refund.status === "requires_action") {
        return <p>Stripe demande une intervention. Consulte le remboursement dans le tableau de bord Stripe.</p>;
    }
    return <p>Le remboursement est en attente de confirmation chez Stripe.</p>;
}

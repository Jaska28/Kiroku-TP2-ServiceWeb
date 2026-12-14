import {SignInButton} from "@clerk/nextjs";
import {auth} from "@clerk/nextjs/server";
import Link from "next/link";
import {Suspense} from "react";
import {OrderStatus, Role} from "@/generated/prisma/enums";
import {requestRefund} from "@/src/actions/refund.actions";
import prisma from "@/src/lib/prisma";
import {getRefundWindow} from "@/src/lib/refund-window";

const statusDisplay = {
    PENDING: {label: "En attente", className: "badge-warning"},
    PAID: {label: "Payée", className: "badge-success"},
    EXPIRED: {label: "Expirée", className: "badge-neutral"},
    REFUNDED: {label: "Remboursée", className: "badge-info"},
    CANCELED: {label: "Annulée", className: "badge-neutral"},
} satisfies Record<OrderStatus, {label: string; className: string}>;

const dateFormatter = new Intl.DateTimeFormat("fr-CA", {
    dateStyle: "long",
    timeZone: "America/Montreal",
});

export default function PurchasesPage() {
    return (
        <section className="mx-auto max-w-3xl px-6 py-10">
            <h1 className="mb-6 text-3xl font-bold">Mes achats</h1>
            <Suspense fallback={<p>Chargement de tes commandes…</p>}>
                <PurchaseHistory />
            </Suspense>
        </section>
    );
}

async function PurchaseHistory() {
    const {userId} = await auth();

    if (!userId) {
        return (
            <SignInButton mode="modal">
                <button type="button" className="btn btn-primary">Se connecter pour voir mes achats</button>
            </SignInButton>
        );
    }

    // Scope the query to the user from the authenticated session.
    const user = await prisma.user.findUnique({
        where: {clerkId: userId},
        select: {
            role: true,
            orders: {
                orderBy: [{createdAt: "desc"}, {orderId: "desc"}],
                select: {
                    orderId: true,
                    createdAt: true,
                    paidAt: true,
                    refundRequestedAt: true,
                    stripePaymentIntentId: true,
                    status: true,
                    totalCents: true,
                    currency: true,
                    items: {
                        orderBy: {productName: "asc"},
                        select: {orderItemId: true, productName: true},
                    },
                },
            },
        },
    });

    const orders = user?.orders ?? [];
    const supportLink = user?.role === Role.ADMIN && (
        <Link href="/purchases/refunds" className="btn btn-outline btn-sm">
            Demandes de remboursement
        </Link>
    );

    if (orders.length === 0) {
        return (
            <div className="space-y-4">
                <p>Tu n’as encore aucune commande.</p>
                <div className="flex flex-wrap gap-3">
                    <Link href="/catalog" className="btn btn-primary btn-sm">Parcourir le catalogue</Link>
                    {supportLink}
                </div>
            </div>
        );
    }

    const {now, cutoff} = getRefundWindow();
    return (
        <div className="space-y-4">
            {supportLink}
            <ul className="space-y-4">
                {orders.map((order) => {
                    const status = statusDisplay[order.status];
                    const total = new Intl.NumberFormat("fr-CA", {
                        style: "currency",
                        currency: order.currency,
                    }).format(order.totalCents / 100);
                    const paidAt = order.paidAt;
                    const canRequestRefund = order.status === OrderStatus.PAID &&
                        Boolean(order.stripePaymentIntentId) &&
                        !order.refundRequestedAt &&
                        paidAt !== null && paidAt <= now && paidAt > cutoff;
    
                    return (
                        <li key={order.orderId} className="rounded-xl border border-base-300 bg-base-100 p-5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <time dateTime={order.createdAt.toISOString()} className="font-semibold">
                                    {dateFormatter.format(order.createdAt)}
                                </time>
                                <span className={`badge ${status.className}`}>{status.label}</span>
                            </div>
                            <ul className="mt-3 space-y-1">
                                {order.items.map((item) => <li key={item.orderItemId}>{item.productName}</li>)}
                            </ul>
                            <p className="mt-4 border-t border-base-300 pt-3 font-semibold">
                                Total : {total}
                            </p>
                            {order.status === OrderStatus.PAID && order.refundRequestedAt && (
                                <p className="mt-3 text-sm" role="status">Demande de remboursement reçue.</p>
                            )}
                            {canRequestRefund && (
                                <form action={requestRefund} className="mt-3">
                                    <input type="hidden" name="orderId" value={order.orderId} />
                                    <button type="submit" className="btn btn-outline btn-sm">
                                        Demander un remboursement
                                    </button>
                                </form>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

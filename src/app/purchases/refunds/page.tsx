import {auth} from "@clerk/nextjs/server";
import Link from "next/link";
import {Suspense} from "react";
import {OrderStatus, Role} from "@/generated/prisma/enums";
import {refundOrder} from "@/src/actions/refund.actions";
import prisma from "@/src/lib/prisma";

export default function RefundRequestsPage() {
    return (
        <section className="mx-auto max-w-3xl px-6 py-10">
            <Link href="/purchases" className="btn btn-ghost btn-sm">Retour à mes achats</Link>
            <h1 className="my-6 text-3xl font-bold">Demandes de remboursement</h1>
            <Suspense fallback={<p>Chargement des demandes…</p>}>
                <RefundRequests />
            </Suspense>
        </section>
    );
}

async function RefundRequests() {
    const {userId} = await auth();
    const user = userId && await prisma.user.findUnique({
        where: {clerkId: userId},
        select: {role: true},
    });
    if (!user || user.role !== Role.ADMIN) {
        return <p>Cette page est réservée au soutien.</p>;
    }

    const orders = await prisma.order.findMany({
        where: {status: OrderStatus.PAID, refundRequestedAt: {not: null}},
        orderBy: {refundRequestedAt: "asc"},
        select: {
            orderId: true,
            totalCents: true,
            currency: true,
            user: {select: {username: true}},
            items: {select: {orderItemId: true, productName: true}},
        },
    });

    if (orders.length === 0) {
        return <p>Aucune demande en attente.</p>;
    }

    return (
        <ul className="space-y-4">
            {orders.map((order) => {
                const total = new Intl.NumberFormat("fr-CA", {
                    style: "currency",
                    currency: order.currency,
                }).format(order.totalCents / 100);

                return (
                    <li key={order.orderId} className="space-y-3 rounded-xl border border-base-300 bg-base-100 p-5">
                        <p className="font-semibold">{order.user.username} · {total}</p>
                        <ul>
                            {order.items.map((item) => <li key={item.orderItemId}>{item.productName}</li>)}
                        </ul>
                        <form action={refundOrder}>
                            <input type="hidden" name="orderId" value={order.orderId} />
                            <button type="submit" className="btn btn-primary btn-sm">Rembourser {total}</button>
                        </form>
                    </li>
                );
            })}
        </ul>
    );
}

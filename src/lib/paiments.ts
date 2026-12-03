import "server-only";
import {stripe} from "./stripe";
import {OrderStatus} from "@/generated/prisma/enums";

type CheckoutOrder = {
    orderId: string;
    status: OrderStatus;
    currency: string;
    subtotalCents: number;
    qstCents: number; // Quebec sales tax
    gstCents: number; // Goods and services tax
    totalCents: number;
    items: {
        productName: string;
        unitPriceCents: number;
    }[];
};


export function createCheckoutSession(
    order: CheckoutOrder,
    appUrl: string
) {
    if (order.status !== OrderStatus.PENDING) {
        throw new Error("La commande doit être pending");
    }

}
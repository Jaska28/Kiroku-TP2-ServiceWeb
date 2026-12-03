import "server-only";
import {stripe} from "./stripe";
import type {OrderStatus} from "@/generated/prisma/enums";

type CheckoutOrder = {
    orderId: string;
    status: OrderStatus;

}


export function createCheckoutSession() {

}
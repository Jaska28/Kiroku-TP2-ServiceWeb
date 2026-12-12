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

/**
 * Creates a Stripe checkout session for the given order.
 * It takes an order in pending state to convert it to a stripe checkout session.
 */
export async function createCheckoutSession(
    order: CheckoutOrder,
    appUrl: string
) {
    if (order.status !== OrderStatus.PENDING) {
        throw new Error("Order status must be pending to create a checkout session");
    }

    // reminder, reduce pass every member of an array.
    const itemsSubtotal = order.items.reduce(
        (totalCents, item) => totalCents + item.unitPriceCents,
        0
    );

    // Check that the subtotal and total match the order's values calculated in the server side.
    if (itemsSubtotal !== order.subtotalCents) {
        throw new Error("Subtotal mismatch");
    }

    if (order.subtotalCents + order.qstCents + order.gstCents !== order.totalCents) {
        throw new Error("Total mismatch");
    }

    // Adapting the order items to the objects expected by Stripe's API.
    const lineItems = [
        // reminder: map is creating a new array by transforming each element of the original array.
        // reminder: the spread operator (...) is used to expand an array into individual elements.
        // Without the spread, the result array will be a nested array. Stripe doesn't want it like this.
        ...order.items.map(item => ({
                    price_data: {
                        currency: order.currency,
                        product_data: {
                            name: item.productName,
                        },
                        unit_amount: item.unitPriceCents,
                    },
                    quantity: 1,
                }
            )
        ),
        // Add taxes as separate line items if they are greater than 0
        // Could have used if and push, but this is more functional and concise.
        ...(order.qstCents > 0
                ? [{
                    price_data: {
                        currency: order.currency,
                        product_data: {
                            name: "TVQ",
                        },
                        unit_amount: order.qstCents,
                    },
                    quantity: 1,
                }]
                : []
        ),
        ...(order.gstCents > 0
                ? [{
                    price_data: {
                        currency: order.currency,
                        product_data: {
                            name: "TPS",
                        },
                        unit_amount: order.gstCents,
                    },
                    quantity: 1,
                }]
                : []
        ),
    ];

    const session = await stripe.checkout.sessions.create(
        {
            mode: "payment",
            line_items: lineItems,
            client_reference_id: order.orderId,
            metadata: {orderId: order.orderId},
            success_url: `${appUrl}/paiement/succes?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${appUrl}/paiement/cancel?order_id=${order.orderId}`,
            expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
        },
        {
            idempotencyKey: `checkout-${order.orderId}`,
        },
    );
    
    if (!session.url) {
        throw new Error("Failed to create checkout session");
    }

    return {id: session.id, url: session.url};
}
// All amounts are integer cents.
export const GST_RATE_PERCENT = 5;
// 9.975 % expressed as 9975 / 100_000.
const QST_RATE_NUMERATOR = 9975;
const QST_RATE_DENOMINATOR = 100_000;

export type OrderTotals = {
    subtotalCents: number;
    gstCents: number;
    qstCents: number;
    totalCents: number;
};

export function sumCents(amountsCents: readonly number[]): number {
    return amountsCents.reduce((total, amount) => total + amount, 0);
}

export function calculateGstCents(subtotalCents: number): number {
    return Math.round((subtotalCents * GST_RATE_PERCENT) / 100);
}

export function calculateQstCents(subtotalCents: number): number {
    return Math.round((subtotalCents * QST_RATE_NUMERATOR) / QST_RATE_DENOMINATOR);
}

// Each tax is computed on the subtotal and rounded separately.
export function calculateOrderTotals(subtotalCents: number): OrderTotals {
    const gstCents = calculateGstCents(subtotalCents);
    const qstCents = calculateQstCents(subtotalCents);

    return {
        subtotalCents,
        gstCents,
        qstCents,
        totalCents: subtotalCents + gstCents + qstCents,
    };
}

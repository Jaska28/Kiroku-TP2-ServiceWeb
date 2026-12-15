import { describe, expect, it } from "vitest";
import {
    calculateGstCents,
    calculateOrderTotals,
    calculateQstCents,
    sumCents,
} from "@/src/lib/taxes";

describe("taxes", () => {
    it("calculates taxes for a 499-cent item", () => {
        expect(calculateOrderTotals(499)).toEqual({
            subtotalCents: 499,
            gstCents: 25, // 24.95 -> 25
            qstCents: 50, // 49.775 -> 50
            totalCents: 574,
        });
    });

    it("calculates taxes for a multi-item cart", () => {
        const subtotal = sumCents([499, 1299, 2000]);
        expect(subtotal).toBe(3798);
        expect(calculateOrderTotals(subtotal)).toEqual({
            subtotalCents: 3798,
            gstCents: 190, // 189.9
            qstCents: 379, // 378.8805
            totalCents: 4367,
        });
    });

    it("returns zeros for an empty cart", () => {
        expect(sumCents([])).toBe(0);
        expect(calculateOrderTotals(0)).toEqual({
            subtotalCents: 0,
            gstCents: 0,
            qstCents: 0,
            totalCents: 0,
        });
    });

    it("rounds half cents up", () => {
        expect(calculateGstCents(10)).toBe(1); // 0.5 -> 1
        expect(calculateGstCents(9)).toBe(0); // 0.45 -> 0
        expect(calculateQstCents(100)).toBe(10); // 9.975 -> 10
        expect(calculateQstCents(50)).toBe(5); // 4.9875 -> 5
    });

    it("total equals subtotal + GST + QST", () => {
        for (const subtotal of [1, 99, 499, 1000, 12_345, 99_999]) {
            const t = calculateOrderTotals(subtotal);
            expect(t.totalCents).toBe(t.subtotalCents + t.gstCents + t.qstCents);
        }
    });

    it("only returns integers", () => {
        for (const subtotal of [1, 7, 499, 3333, 123_457]) {
            const t = calculateOrderTotals(subtotal);
            for (const value of Object.values(t)) {
                expect(Number.isInteger(value)).toBe(true);
            }
        }
    });
});

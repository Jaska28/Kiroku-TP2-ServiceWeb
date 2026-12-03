import "server-only";
import Stripe from "stripe";

const secretKey = process.env.STRIPE_SECRET_KEY;

if (!secretKey?.startsWith("sk_test_")) {
    throw new Error("La secret key doit être une clé test")
}

export const stripe = new Stripe(secretKey, {
    apiVersion:"2026-11-18.endive",
})
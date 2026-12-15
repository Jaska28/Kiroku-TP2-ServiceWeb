import "server-only";
import Stripe from "stripe";
import {env} from "@/src/lib/env";

const secretKey = env.STRIPE_SECRET_KEY;

if (!secretKey) {
    throw new Error("La secret key doit être une clé test")
}

export const stripe = new Stripe(secretKey, {
    apiVersion:"2026-11-18.endive",
})

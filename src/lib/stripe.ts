import "server-only";
import Stripe from "stripe";
import {env} from "@/src/lib/env";

export const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion:"2026-11-18.endive",
})

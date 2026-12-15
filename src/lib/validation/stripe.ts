import {z} from "zod";
import {schemaUuid} from "./commun";

export const schemaCheckoutProducts = z.array(schemaUuid).min(1, "Le panier est vide.");

export const schemaCheckoutSessionId = z.string()
    .regex(/^cs_[A-Za-z0-9_]+$/, "L’identifiant de session Stripe est invalide.");

export const schemaStripeRefundId = z.string()
    .regex(/^re_[A-Za-z0-9]+$/, "L’identifiant de remboursement Stripe est invalide.");

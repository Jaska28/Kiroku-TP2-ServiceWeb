import "dotenv/config";
import Stripe from "stripe";
import {PrismaNeon} from "@prisma/adapter-neon";
import {PrismaClient} from "../generated/prisma/client";

// Usage : npm run script:expirer -- <orderId | cs_test_...>
// Expire la session Checkout (mode test) afin que Stripe émette
// checkout.session.expired, reçu par `stripe listen` puis par le webhook.
async function main() {
    const cle = process.env.STRIPE_SECRET_KEY;
    const connectionString = process.env.DATABASE_URL;
    const cible = process.argv[2];

    if (!cle?.startsWith("sk_test_")) {
        throw new Error("Refusé : STRIPE_SECRET_KEY doit être une clé de test (sk_test_).");
    }
    if (!cible) {
        throw new Error("Usage : npm run script:expirer -- <orderId | cs_test_...>");
    }

    let sessionId = cible;
    if (!cible.startsWith("cs_")) {
        if (!connectionString) {
            throw new Error("DATABASE_URL est requis pour chercher une commande.");
        }
        const prisma = new PrismaClient({adapter: new PrismaNeon({connectionString})});
        try {
            const order = await prisma.order.findUnique({
                where: {orderId: cible},
                select: {stripeCheckoutSessionId: true},
            });
            if (!order?.stripeCheckoutSessionId) {
                throw new Error(`Aucune session Stripe pour la commande ${cible}.`);
            }
            sessionId = order.stripeCheckoutSessionId;
        } finally {
            await prisma.$disconnect();
        }
    }

    const stripe = new Stripe(cle);
    const session = await stripe.checkout.sessions.expire(sessionId);
    console.info(`Session ${session.id} : statut ${session.status}`);
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});

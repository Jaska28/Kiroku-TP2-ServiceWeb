import "dotenv/config";
import Stripe from "stripe";
import {PrismaNeon} from "@prisma/adapter-neon";
import {PrismaClient} from "../generated/prisma/client";

// Usage : npm run script:concurrence   (l'application doit tourner : npm run dev)
//
// Le projet n'a pas de stock : le risque de concurrence est la double livraison
// d'un même paiement. Le webhook protège contre cela de deux façons :
//  1. WebhookEvent.id est unique : un même événement rejoué en parallèle n'est
//     traité qu'une fois (les autres répondent duplicate: true).
//  2. updateMany exige status = PENDING : même avec des événements distincts,
//     une seule requête fait passer la commande à PAID.
// On envoie N requêtes simultanées signées avec le vrai secret de webhook
// (données fictives, nettoyées à la fin) puis on compte les résultats.
const N = 10;
const AMOUNT_CENTS = 499;

async function envoyer(url: string, secret: string, stripe: Stripe, eventId: string, sessionId: string) {
    const payload = JSON.stringify({
        id: eventId,
        object: "event",
        type: "checkout.session.completed",
        created: Math.floor(Date.now() / 1000),
        data: {
            object: {
                id: sessionId,
                object: "checkout.session",
                payment_status: "paid",
                amount_total: AMOUNT_CENTS,
                currency: "cad",
                payment_intent: `pi_lab_${sessionId}`,
            },
        },
    });
    const signature = stripe.webhooks.generateTestHeaderString({payload, secret});
    const response = await fetch(url, {
        method: "POST",
        headers: {"stripe-signature": signature, "content-type": "application/json"},
        body: payload,
    });
    return {status: response.status, body: await response.text()};
}

async function main() {
    const cle = process.env.STRIPE_SECRET_KEY;
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    const connectionString = process.env.DATABASE_URL;
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (!cle?.startsWith("sk_test_")) {
        throw new Error("Refusé : STRIPE_SECRET_KEY doit être une clé de test (sk_test_).");
    }
    if (!secret || !connectionString || !baseUrl) {
        throw new Error("Configure STRIPE_WEBHOOK_SECRET, DATABASE_URL et NEXT_PUBLIC_APP_URL dans .env.");
    }

    const url = new URL("/api/webhooks/stripe", baseUrl).toString();
    const stripe = new Stripe(cle);
    const prisma = new PrismaClient({adapter: new PrismaNeon({connectionString})});
    const suffixe = Date.now().toString();
    const eventIds: string[] = [];

    const user = await prisma.user.create({
        data: {clerkId: `user_lab_${suffixe}`, username: `lab_${suffixe}`},
    });

    try {
        const creerCommande = (sessionId: string) =>
            prisma.order.create({
                data: {
                    userId: user.userId,
                    subtotalCents: AMOUNT_CENTS,
                    gstCents: 0,
                    qstCents: 0,
                    totalCents: AMOUNT_CENTS,
                    stripeCheckoutSessionId: sessionId,
                },
            });

        // Scénario 1 : le même événement livré N fois en parallèle.
        const session1 = `cs_test_lab_a_${suffixe}`;
        const order1 = await creerCommande(session1);
        const event1 = `evt_lab_a_${suffixe}`;
        eventIds.push(event1);
        const reponses1 = await Promise.all(
            Array.from({length: N}, () => envoyer(url, secret, stripe, event1, session1)),
        );
        const duplicatas = reponses1.filter((r) => r.body.includes('"duplicate":true')).length;
        const paid1 = await prisma.order.count({where: {orderId: order1.orderId, status: "PAID"}});
        const evenements1 = await prisma.webhookEvent.count({where: {id: event1}});

        // Scénario 2 : N événements distincts pour la même session.
        const session2 = `cs_test_lab_b_${suffixe}`;
        const order2 = await creerCommande(session2);
        const ids2 = Array.from({length: N}, (_, i) => `evt_lab_b${i}_${suffixe}`);
        eventIds.push(...ids2);
        await Promise.all(ids2.map((id) => envoyer(url, secret, stripe, id, session2)));
        const paid2 = await prisma.order.count({where: {orderId: order2.orderId, status: "PAID"}});

        console.info(`Scénario 1 (même événement x${N}) : PAID=${paid1}, WebhookEvent=${evenements1}, duplicata=${duplicatas}`);
        console.info(`Scénario 2 (${N} événements distincts) : PAID=${paid2}`);

        const statuts = reponses1.map((r) => r.status);
        if (paid1 !== 1 || evenements1 !== 1 || paid2 !== 1 || statuts.some((s) => s !== 200)) {
            throw new Error(`ÉCHEC : doublon ou erreur détecté (statuts HTTP : ${statuts.join(",")}).`);
        }
        console.info("OK : aucun doublon.");
    } finally {
        await prisma.webhookEvent.deleteMany({where: {id: {in: eventIds}}});
        await prisma.order.deleteMany({where: {userId: user.userId}});
        await prisma.user.delete({where: {userId: user.userId}});
        await prisma.$disconnect();
    }
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});

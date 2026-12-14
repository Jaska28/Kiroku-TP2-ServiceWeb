import Link from "next/link";

export default function PaymentCancel() {
    return (
        <main>
            <h1>Paiement interrompu</h1>
            <p>Vous avez quitté Stripe Checkout.</p>
            <Link href="/panier">Retour au panier</Link>
        </main>
    );
}

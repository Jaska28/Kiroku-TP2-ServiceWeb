"use client";

import {useRouter} from "next/navigation";
import {useEffect, useState} from "react";

const REFRESH_INTERVAL_MS = 3000;
const REFRESH_LIMIT_MS = 60000;

export function PendingPaymentStatus() {
    const router = useRouter();
    const [timedOut, setTimedOut] = useState(false);

    useEffect(() => {
        const interval = window.setInterval(() => router.refresh(), REFRESH_INTERVAL_MS);
        const timeout = window.setTimeout(() => {
            window.clearInterval(interval);
            setTimedOut(true);
        }, REFRESH_LIMIT_MS);

        return () => {
            window.clearInterval(interval);
            window.clearTimeout(timeout);
        };
    }, [router]);

    return (
        <div className="space-y-3">
            <p role="status">
                {timedOut
                    ? "La confirmation prend plus de temps que prévu. Tu peux vérifier l’état sans repayer."
                    : "Nous attendons la confirmation de Stripe. Cette page s’actualise automatiquement."}
            </p>
            {timedOut && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => router.refresh()}>
                    Vérifier l’état du paiement
                </button>
            )}
        </div>
    );
}

"use client";

import {useActionState} from "react";
import {refundOrder} from "@/src/actions/refund.actions";

export function RefundForm({orderId, total}: {orderId: string; total: string}) {
    const [state, action, pending] = useActionState(refundOrder, {error: ""});

    return (
        <form action={action} className="space-y-2">
            <input type="hidden" name="orderId" value={orderId} />
            <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
                {pending ? "Vérification auprès de Stripe…" : `Rembourser ${total}`}
            </button>
            {state.error && <p role="alert">{state.error}</p>}
        </form>
    );
}

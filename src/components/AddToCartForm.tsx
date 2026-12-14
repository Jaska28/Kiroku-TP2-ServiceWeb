import {addToCart} from "@/src/actions/cart.actions";

export function AddToCartForm({anilistId, type}: {anilistId: string | number; type: string}) {
    return (
        <form action={addToCart}>
            <input type="hidden" name="anilistId" value={anilistId} />
            <input type="hidden" name="type" value={type} />
            <button type="submit" className="btn btn-outline btn-primary btn-sm w-full">
                Ajouter au panier
            </button>
        </form>
    );
}

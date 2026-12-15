import {addToCart} from "@/src/actions/cart.actions";
import {MediaType} from "@/src/lib/types";

type Props = {
    anilistId: number;
    type: MediaType;
    editionNumbers: number[];
};

export function AddToCartForm({anilistId, type, editionNumbers}: Props) {
    if (editionNumbers.length === 0) {
        return <p className="text-sm">Aucune édition offerte pour le moment.</p>;
    }

    const editionLabel = type === MediaType.MANGA ? "Tome" : "Épisode";

    return (
        <form action={addToCart} className="space-y-3">
            <input type="hidden" name="anilistId" value={anilistId} />
            <input type="hidden" name="type" value={type} />
            <label className="block space-y-1">
                <span className="block text-sm font-semibold">{editionLabel}</span>
                <select name="editionNumber" className="select select-sm w-full bg-base-100 text-base-content" required>
                    {editionNumbers.map((number) => (
                        <option key={number} value={number}>{editionLabel} {number}</option>
                    ))}
                </select>
            </label>
            <button type="submit" className="btn btn-primary btn-sm w-full">
                Ajouter au panier
            </button>
        </form>
    );
}

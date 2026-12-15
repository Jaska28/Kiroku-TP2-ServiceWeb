"use client";

import {useState} from "react";
import {addToCart} from "@/src/actions/cart.actions";
import {MediaType} from "@/src/lib/types";

type Props = {
    anilistId: number;
    type: MediaType;
    options: {anilistId: number; label: string; numbers: number[]}[];
};

export function AddToCartForm({anilistId, type, options}: Props) {
    const [selectedId, setSelectedId] = useState(anilistId);
    const selected = options.find((option) => option.anilistId === selectedId);
    const numbers = selected?.numbers ?? [];
    const isManga = type === MediaType.MANGA;
    const label = isManga ? "Tome" : "Épisode";

    return (
        <form action={addToCart} className="space-y-3">
            <input type="hidden" name="anilistId" value={selectedId} />
            <input type="hidden" name="type" value={type} />
            {!isManga && (
                <label className="block space-y-1">
                    <span className="block text-sm font-semibold">Saison</span>
                    <select
                        className="select select-sm w-full bg-base-100 text-base-content"
                        value={selectedId}
                        onChange={(event) => setSelectedId(Number(event.target.value))}
                    >
                        {options.map((option) => (
                            <option key={option.anilistId} value={option.anilistId}>{option.label}</option>
                        ))}
                    </select>
                </label>
            )}
            {numbers.length === 0 ? (
                <p className="text-sm">{isManga ? "Aucun tome offert pour le moment." : "Aucun épisode offert pour le moment."}</p>
            ) : (
                <>
                    <label className="block space-y-1">
                        <span className="block text-sm font-semibold">{label}</span>
                        <select key={selectedId} name="editionNumber" className="select select-sm w-full bg-base-100 text-base-content" required>
                            {numbers.map((number) => (
                                <option key={number} value={number}>{label} {number}</option>
                            ))}
                        </select>
                    </label>
                    <button type="submit" className="btn btn-primary btn-sm w-full">
                        Ajouter au panier
                    </button>
                </>
            )}
        </form>
    );
}

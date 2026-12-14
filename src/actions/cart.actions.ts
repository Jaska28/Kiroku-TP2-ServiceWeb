"use server";

import {redirect} from "next/navigation";
import {EditionType} from "@/generated/prisma/enums";
import {getMediaFromAnilist, mediaAnilistToPrisma} from "@/src/lib/anilist";
import {setCartProduct} from "@/src/lib/cart";
import prisma from "@/src/lib/prisma";
import {MediaType} from "@/src/lib/types";

export async function addToCart(formData: FormData) {
    const anilistId = Number(formData.get("anilistId"));
    const type = formData.get("type");

    if (!Number.isSafeInteger(anilistId) || anilistId <= 0 ||
        (type !== MediaType.ANIME && type !== MediaType.MANGA)) {
        throw new Error("L’œuvre sélectionnée est invalide.");
    }

    const anilistMedia = await getMediaFromAnilist(anilistId, "id", type);
    if (!anilistMedia) {
        throw new Error("L’œuvre sélectionnée est introuvable.");
    }

    const mediaData = mediaAnilistToPrisma(anilistMedia);
    const editionType = type === MediaType.MANGA ? EditionType.MANGA_VOLUME : EditionType.ANIME_EPISODE;
    const editionLabel = type === MediaType.MANGA ? "Tome 1" : "Épisode 1";
    const product = await prisma.$transaction(async (tx) => {
        const media = await tx.media.upsert({
            where: {anilistId},
            create: mediaData,
            update: {title: mediaData.title},
            select: {mediaId: true},
        });

        // Reuse edition 1 for the same media and preserve its configured price.
        const edition = {mediaId: media.mediaId, editionType, editionNumber: 1};
        return tx.product.upsert({
            where: {mediaId_editionType_editionNumber: edition},
            create: {...edition, name: `${mediaData.title} - ${editionLabel}`},
            update: {editionNumber: edition.editionNumber},
            select: {productId: true},
        });
    });

    await setCartProduct(product.productId, true);
    redirect("/panier");
}

export async function removeFromCart(formData: FormData) {
    const productId = formData.get("productId");
    if (typeof productId === "string") {
        await setCartProduct(productId, false);
    }
}

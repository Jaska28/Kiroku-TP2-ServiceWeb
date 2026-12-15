"use server";

import {redirect} from "next/navigation";
import {EditionType} from "@/generated/prisma/enums";
import {getMediaFromAnilist, mediaAnilistToPrisma} from "@/src/lib/anilist";
import {setCartProduct} from "@/src/lib/cart";
import prisma from "@/src/lib/prisma";
import {MediaType} from "@/src/lib/types";
import {schemaCartEdition} from "@/src/lib/validation/cart";
import {premierMessage, schemaUuid} from "@/src/lib/validation/commun";

export async function addToCart(formData: FormData) {
    const input = schemaCartEdition.safeParse({
        anilistId: formData.get("anilistId"),
        type: formData.get("type"),
        editionNumber: formData.get("editionNumber"),
    });
    if (!input.success) {
        throw new Error(premierMessage(input.error));
    }
    const {anilistId, type, editionNumber} = input.data;

    const anilistMedia = await getMediaFromAnilist(anilistId, "id", type);
    if (!anilistMedia) {
        throw new Error("L’œuvre sélectionnée est introuvable.");
    }

    const isManga = type === MediaType.MANGA;
    const editionType = isManga ? EditionType.MANGA_VOLUME : EditionType.ANIME_EPISODE;
    const editionLabel = isManga ? "Tome" : "Épisode";
    const total = isManga ? anilistMedia.volumes : anilistMedia.episodes;

    if (total == null) {
        // When AniList has no count, only existing products can be added.
        const existing = await prisma.product.findFirst({
            where: {media: {anilistId}, editionType, editionNumber},
            select: {productId: true},
        });
        if (!existing) {
            throw new Error(isManga ? "Ce tome n’est pas offert." : "Cet épisode n’est pas offert.");
        }

        await setCartProduct(existing.productId, true);
        redirect("/cart");
    }

    if (editionNumber > total) {
        throw new Error(isManga
            ? "Le numéro choisi dépasse le nombre de tomes indiqué par AniList."
            : "Le numéro choisi dépasse le nombre d’épisodes indiqué par AniList.");
    }

    const mediaData = mediaAnilistToPrisma(anilistMedia);
    const product = await prisma.$transaction(async (tx) => {
        const media = await tx.media.upsert({
            where: {anilistId},
            create: mediaData,
            update: {title: mediaData.title},
            select: {mediaId: true},
        });

        // Reuse the selected edition and preserve its configured price.
        const edition = {mediaId: media.mediaId, editionType, editionNumber};
        return tx.product.upsert({
            where: {mediaId_editionType_editionNumber: edition},
            create: {...edition, name: `${mediaData.title} - ${editionLabel} ${editionNumber}`},
            update: {editionNumber: edition.editionNumber},
            select: {productId: true},
        });
    });

    await setCartProduct(product.productId, true);
    redirect("/cart");
}

export async function removeFromCart(formData: FormData) {
    const input = schemaUuid.safeParse(formData.get("productId"));
    if (input.success) {
        await setCartProduct(input.data, false);
    }
}

import "server-only";

import {cache} from "react";
import {EditionType} from "@/generated/prisma/enums";
import {getMediaFromAnilist, type AnilistMedia} from "@/src/lib/anilist";
import prisma from "@/src/lib/prisma";
import {MediaType} from "@/src/lib/types";

const MAX_RELATED_SEASONS = 8;

async function followSeasons(media: AnilistMedia, direction: "PREQUEL" | "SEQUEL") {
    const seasons: AnilistMedia[] = [];
    const seen = new Set([media.anilistId]);
    let current = media;

    // Stop at ambiguous branches and keep specials and movies out of the TV season list.
    for (let index = 0; index < MAX_RELATED_SEASONS; index++) {
        const candidates = new Set(
            (current.relations?.edges ?? []).flatMap((edge) =>
                edge?.relationType === direction && edge.node?.type === MediaType.ANIME &&
                    edge.node.format === "TV" && !seen.has(edge.node.anilistId)
                    ? [edge.node.anilistId]
                    : [],
            ),
        );
        if (candidates.size !== 1) break;

        const [id] = candidates;
        const related = await getMediaFromAnilist(id, "id", MediaType.ANIME);
        if (!related || related.anilistId !== id || related.format !== "TV") break;

        seasons.push(related);
        seen.add(id);
        current = related;
    }

    return seasons;
}

export const getAnimeSeasonNumber = cache(async (anilistId: number) => {
    const media = await getMediaFromAnilist(anilistId, "id", MediaType.ANIME);
    if (media?.format !== "TV") return null;

    const precedingSeasons = await followSeasons(media, "PREQUEL");
    return precedingSeasons.length + 1;
});

export async function getMediaPurchaseOptions(media: AnilistMedia, type: MediaType) {
    const isManga = type === MediaType.MANGA;
    const related = !isManga && media.format === "TV"
        ? await Promise.all([followSeasons(media, "PREQUEL"), followSeasons(media, "SEQUEL")])
        : [[], []];
    const [before, after] = related;
    const seasons = [...new Map([...before.reverse(), media, ...after]
        .map((entry) => [entry.anilistId, entry])).values()];
    const totalFor = (entry: AnilistMedia) => isManga ? entry.volumes : entry.episodes;
    const unknownIds = seasons.filter((entry) => totalFor(entry) == null).map((entry) => entry.anilistId);
    const existing = unknownIds.length === 0 ? [] : await prisma.product.findMany({
        where: {
            media: {anilistId: {in: unknownIds}},
            editionType: isManga ? EditionType.MANGA_VOLUME : EditionType.ANIME_EPISODE,
            editionNumber: {gt: 0},
        },
        orderBy: {editionNumber: "asc"},
        select: {editionNumber: true, media: {select: {anilistId: true}}},
    });

    return seasons.map((entry, index) => {
        const total = totalFor(entry);
        const title = entry.title.english ?? entry.title.romaji ?? entry.title.native;
        return {
            anilistId: entry.anilistId,
            label: title ? `Saison ${index + 1} · ${title}` : `Saison ${index + 1}`,
            numbers: total == null
                ? existing.filter((product) => product.media.anilistId === entry.anilistId)
                    .map(({editionNumber}) => editionNumber)
                : Array.from({length: total}, (_, number) => number + 1),
        };
    });
}

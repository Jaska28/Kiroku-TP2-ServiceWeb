import {z} from "zod";
import "./commun";
import {MediaType} from "../types";

const ENTIER_MAX_POSTGRES = 2_147_483_647;

export const schemaTypeMedia = z.enum(MediaType, "Le type de média est invalide.");

export const schemaAnilistId = z
    .int("Le média est invalide.")
    .positive("Le média est invalide.")
    .max(ENTIER_MAX_POSTGRES, "Le média est invalide.");

// Pour un identifiant reçu en texte (URL ou formulaire). On évite z.coerce.number(),
// qui transforme "" et null en 0, et accepte "0x10" ou "1e3".
export const schemaAnilistIdTexte = z
    .string("Le média est invalide.")
    .regex(/^[1-9]\d{0,9}$/, "Le média est invalide.")
    .transform(Number)
    .pipe(schemaAnilistId);

// ?type=anime|manga : une valeur absente, répétée ou inconnue donne les animes.
export const schemaParamsType = z.object({
    type: z.string().toUpperCase().pipe(schemaTypeMedia).catch(MediaType.ANIME),
});

export const schemaParamsMedia = z.object({id: schemaAnilistIdTexte});

// --- Réponses de l’API AniList ---
const texte = z.string().nullish();
const nombre = z.number().nullish();

export const schemaAnilistMedia = z.object({
    anilistId: schemaAnilistId,
    idMal: nombre,
    title: z.object({english: texte, romaji: texte, native: texte}),
    format: texte,
    type: texte,
    status: texte,
    episodes: nombre,
    chapters: nombre,
    volumes: nombre,
    relations: z.object({
        edges: z.array(z.object({
            relationType: texte,
            node: z.object({
                anilistId: schemaAnilistId,
                type: texte,
                format: texte,
            }).nullish(),
        }).nullable()).nullish(),
    }).nullish(),
    duration: nombre,
    source: texte,
    description: texte,
    coverImage: z.object({large: texte}).nullish(),
    bannerImage: texte,
    genres: z.array(z.string()).nullish(),
    averageScore: nombre,
    startDate: z.object({year: nombre}).nullish(),
});

export const schemaAnilistMediaPage = z.object({
    media: z.array(schemaAnilistMedia),
    pageInfo: z.object({currentPage: z.number(), hasNextPage: z.boolean()}),
});

export const schemaReponseMedia = z.object({
    data: z.object({Media: schemaAnilistMedia.nullable()}),
});

export const schemaReponseMediaPage = z.object({
    data: z.object({Page: schemaAnilistMediaPage.nullable()}),
});

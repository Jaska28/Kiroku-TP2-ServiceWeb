import {z} from "zod";
import {schemaUuid} from "./commun";
import {schemaAnilistId, schemaTypeMedia} from "./media";

// z.number() refuse NaN et Infinity, contrairement à une comparaison avec < et >.
const schemaNote = z
    .number("La note est invalide.")
    .min(0, "La note doit être entre 0 et 10.")
    .max(10, "La note doit être entre 0 et 10.");

const schemaCommentaire = z
    .string("Le commentaire est invalide.")
    .trim()
    .max(2000, "Le commentaire ne peut pas dépasser 2000 caractères.")
    .nullable();

export const schemaEnregistrerNote = z.object({
    anilistId: schemaAnilistId,
    type: schemaTypeMedia,
    rating: schemaNote,
});

export const schemaRetirerNote = z.object({anilistId: schemaAnilistId});

export const schemaAnilistIds = z.array(schemaAnilistId);

export const schemaCreerEvaluation = z.object({
    mediaId: schemaUuid,
    rating: schemaNote,
    comments: schemaCommentaire,
});

export const schemaModifierEvaluation = z.object({
    reviewId: schemaUuid,
    rating: schemaNote,
    comments: schemaCommentaire,
});

import {z} from "zod";
import {schemaUuid} from "./commun";
import {schemaAnilistIdTexte, schemaTypeMedia} from "./media";

const schemaListeId = z.uuid("La liste est invalide.");

const schemaNom = z
    .string("Le nom de la liste est obligatoire.")
    .trim()
    .min(1, "Le nom de la liste est obligatoire.")
    .max(100, "Le nom ne peut pas dépasser 100 caractères.");

const schemaDescription = z
    .string("La description est invalide.")
    .trim()
    .max(500, "La description ne peut pas dépasser 500 caractères.");

// --- Formulaires ---
// z.object retire les champs inconnus : un userId ajouté par le navigateur
// n’atteint jamais resultat.data.
export const schemaCreerListe = z.object({
    name: schemaNom,
    description: schemaDescription.default(""),
    // Une case non cochée n’est pas envoyée par le navigateur.
    isPublic: z.literal("on", "La visibilité est invalide.").optional().transform((valeur) => valeur === "on"),
});

export const schemaModifierListe = schemaCreerListe.extend({mediaListId: schemaListeId});

export const schemaListe = z.object({mediaListId: schemaListeId});

export const schemaAjouterMedia = z.object({
    mediaListId: schemaListeId,
    anilistId: schemaAnilistIdTexte,
    mediaType: schemaTypeMedia,
});

export const schemaElementListe = z.object({
    mediaListId: schemaListeId,
    mediaId: z.uuid("Le média est invalide."),
});

// --- URL ---
export const schemaParamsListe = z.object({id: schemaUuid});

// --- Appels entre fonctions serveur ---
export const schemaDonneesListe = z.object({
    name: schemaNom,
    desc: schemaDescription.nullable(),
    isPublic: z.boolean(),
});

// null signifie « conserver la valeur actuelle ».
export const schemaMajListe = z.object({
    mediaListId: schemaListeId,
    name: schemaNom.nullable(),
    desc: schemaDescription.nullable(),
    isPublic: z.boolean().nullable(),
});

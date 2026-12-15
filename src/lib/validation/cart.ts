import {z} from "zod";
import {schemaAnilistIdTexte, schemaTypeMedia} from "./media";

export const schemaCartEdition = z.strictObject({
    anilistId: schemaAnilistIdTexte,
    type: schemaTypeMedia,
    editionNumber: z.string()
        .regex(/^[1-9]\d{0,9}$/, "Choisis un numéro d’édition valide.")
        .transform(Number)
        .pipe(z.int().max(2_147_483_647, "Le numéro d’édition est trop grand.")),
});

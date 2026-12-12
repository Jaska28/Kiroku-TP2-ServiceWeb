import {z} from "zod";

// Messages par défaut en français pour les règles sans message personnalisé.
z.config(z.locales.frCA());

export const schemaUuid = z.uuid("L’identifiant est invalide.");

// Une pagination hors limites revient à la valeur par défaut au lieu d’échouer.
export const schemaPagination = z.object({
    page: z.int().min(1).max(10_000).catch(1),
    limit: z.int().min(1).max(50).catch(5),
});

/** Premier message d’erreur, pour les interfaces qui n’affichent pas de champs. */
export function premierMessage(error: z.ZodError) {
    return error.issues[0]?.message ?? "Les données sont invalides.";
}

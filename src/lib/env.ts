import "server-only";
import {z} from "zod";

const schemaEnv = z.object({
    DATABASE_URL: z.url({
        protocol: /^postgres(ql)?$/,
        error: "DATABASE_URL doit être une adresse PostgreSQL (postgresql://...).",
    }),
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z
        .string("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY est obligatoire.")
        .startsWith("pk_", "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY doit commencer par pk_."),
    CLERK_SECRET_KEY: z
        .string("CLERK_SECRET_KEY est obligatoire.")
        .startsWith("sk_", "CLERK_SECRET_KEY doit commencer par sk_."),
    ADMIN_USR_ID: z.string().startsWith("user_", "ADMIN_USR_ID doit commencer par user_.").optional(),
    DEMO_MODE: z.enum(["true", "false"], "DEMO_MODE doit valoir true ou false.").optional(),
    ANIME_API: z.url("ANIME_API doit être une URL.").optional(),

    // Required Stripe settings: without .optional(), a missing value stops the app
    // at startup instead of failing at payment time. Live keys are rejected.
    STRIPE_SECRET_KEY: z
        .string()
        .startsWith("sk_test_", "STRIPE_SECRET_KEY doit être une clé de test (sk_test_)."),
    // Used to verify the signature of incoming Stripe webhooks.
    STRIPE_WEBHOOK_SECRET: z
        .string()
        .startsWith("whsec_", "STRIPE_WEBHOOK_SECRET         doit commencer par whsec_."),
            // Base URL for the Stripe success and cancel redirect URLs.
            NEXT_PUBLIC_APP_URL: z.url("NEXT_PUBLIC_APP_URL doit être une URL."),
});

// Une ligne « CLE= » laissée vide dans .env équivaut à une variable absente.
const variables = Object.fromEntries(
    Object.entries(process.env).filter(([, valeur]) => valeur !== ""),
);

// parse (et non safeParse) : une mauvaise configuration doit empêcher le démarrage.
export const env = schemaEnv.parse(variables);

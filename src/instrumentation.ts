// Exécuté une fois par Next.js au démarrage du serveur : lib/env.ts valide
// les variables d’environnement avant la première requête.
export async function register() {
    if (process.env.NEXT_RUNTIME === "nodejs") {
        try {
            await import("@/src/lib/env");
        } catch (error) {
            // Next.js journalise l’erreur, mais laisse le processus actif : on l’arrête.
            console.error("Variables d’environnement invalides :", error);
            process.exit(1);
        }
    }
}

import {z} from "zod";

const ADRESSE_A_VERIFIER = process.argv[2] ?? "http://localhost:3000/";

type verdict = "OK" | "ATTENTION" | "ABSENT" | "SANS OBJET";

type Regle = {
    nom: string;
    juger: (valeur: string | null, reponse: Headers, enHttps: boolean) => { verdict: verdict, explication: string }
}

// HSTS pour Mozilla Observatory
const SIX_MOIS_EN_SECONDES = 6 * 30 * 24 * 60 * 60; // 6 mois approximativement en secondes

const schemaMaxAge = z.coerce.number().int().nonnegative();

const REFERRERS_PRUDENT = ["no-referrer", "same-origin", "strict-origin", "strict-origin-when-cross-origin"];

// content-security-policy: 'script-src ...; style-src ...'
const REGLES: Regle[] = [
    {
        nom: "Content-Security-Policy",
        juger: (valeur) => {
            if (!valeur) {
                return {
                    verdict: "ABSENT",
                    explication: "Aucune liste des sources permises (ouvert au XSS et au Clickjacking"
                };
            }
            const directives = valeur.split(";").map((d) => d.trim());
            const scriptSrc =
                directives.find((d) => d.startsWith("script-src")) ??
                directives.find((d) => d.startsWith('default-src'));
            if (scriptSrc?.includes("unsafe-inline")) {
                return {
                    verdict: "ATTENTION",
                    explication: "Le script-src permet le unsafe-inline"
                };
            }
            return {verdict: "OK", explication: "Les scripts sont limites aux ressources listées"};
        }
    },
    {
        nom: "X-Content-Type-Options",
        juger: (valeur) => {
            return valeur?.toLowerCase() === "nosniff"
                ? {verdict: "OK", explication: "Le navigateur ne devine pas le type de fichier"}
                : {verdict: "ABSENT", explication: "Un fichier texte pourrait être exécuté comme un script"}
        }
    },
    {
        nom: "X-Frame-Options",
        juger: (valeur, reponse) => {
            if (valeur && ["DENY", "SAMEORIGIN"].includes(valeur)) {
                return {verdict: "OK", explication: `${valeur}: pas d'affichage dans le cadre d'un`}
            }
            if (reponse.get("Content-Security-Policy")?.includes("frame-ancestors")) {
                return {verdict: "SANS OBJET", explication: "La politique CSP protège contre le clickjacking"};
            }
            return {verdict: "ABSENT", explication: "La page peut être piégé dans une cadre de clickjacking"};
        }
    },
    {
        nom: "Referrer-Policy",
        juger: (valeur) => {
            if (!valeur) {
                return {verdict: "ABSENT", explication: "On laisse le navigateur décider"};
            }
            const derniere = valeur.split(",").map((v) => v.trim().toLowerCase()).at(-1) ?? "";
            if (REFERRERS_PRUDENT.includes(derniere)) {
                return {verdict: "OK", explication: "Le referrer existe"};
            }
            if (derniere.startsWith("origin")) return {
                verdict: "ATTENTION",
                explication: `${derniere}: Le referrer pourrait divulguer l'origine`
            };
            return {verdict: "ATTENTION", explication: `${derniere}: L'adresse complète part vers d'autre site`};
        }
    },
    {
        nom: "Permissions-Policy",
        juger: (valeur) =>
            valeur
                ? {verdict: "OK", explication: "Les fonctions inutiles du navigateur sont désactivées"}
                : {verdict: "ABSENT", explication: "Caméra, micro, position ... restent demandables"}
    },
    {
        nom: "X-Powered-by",
        juger: (valeur) =>
            valeur
                ? {verdict: "ATTENTION", explication: "Annonce la technologie du serveur"}
                : {verdict: "OK", explication: "Le serveur ne révèle pas sa technologie. Retirer ou mettre 0"}
    },
    {
        nom: "Strict-Transport-Security",
        juger: (valeur, reponse, enHttps) => {
            // dans le cas de localhost on n'a pas de https
            if (!enHttps) return {verdict: "SANS OBJET", explication: "Pas de HTTPS, HSTS non applicable"};
            if (!valeur) return {verdict: "ABSENT", explication: "Le navigateur peut encore revenir en HTTP"};
            const maxAge = schemaMaxAge.safeParse(/max-age=(\d+)/.exec(valeur)?.[1]).data ?? 0;
            if (maxAge < SIX_MOIS_EN_SECONDES) return {
                verdict: "ATTENTION",
                explication: `max-age=${maxAge}: HSTS trop court, moins de 6 mois`
            };
            return {verdict: "OK", explication: "HSTS correctement configuré"};
        }
    }
];

async function verifierEntetes(url: string) {
    const reponse = await fetch(url);
    const enHttps = new URL(reponse.url).protocol === "https:";

    console.log(`{adresse: ${url}, HTTP/1.1 ${reponse.status}\n}`)
    const bilan: Record<verdict, number> = {
        OK: 0,
        ATTENTION: 0,
        ABSENT: 0,
        "SANS OBJET": 0
    };
    for (const regle of REGLES) {
        const {verdict, explication} = regle.juger(reponse.headers.get(regle.nom),reponse.headers,enHttps);
        bilan[verdict]++;
        console.log(`${regle.nom}: ${verdict} - ${explication}`);
    }
    console.log("Bilan:", bilan);
}

verifierEntetes(ADRESSE_A_VERIFIER).catch((erreur: unknown) => {
    console.error("Erreur lors de la vérification des entêtes:", erreur);
});

// Règles ESLint maison : exigence A3 (validation Zod) des laboratoires 2 et 3.
// Exécutées par `npm run lint` et, dans Claude Code, par scripts/verifier-a3.mjs.

// Schémas dont chaque champ a un .catch() : leur parse() ne peut pas échouer sur un objet.
const SCHEMAS_SANS_ECHEC = new Set(["schemaPagination", "schemaParamsType"]);
const METHODES_HTTP = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
const ENV_PERMISES = new Set(["NODE_ENV", "NEXT_RUNTIME"]);

const nomPropriete = (n) => n?.type === "MemberExpression"
    ? (n.computed ? n.property.value : n.property.name) : undefined;
const estFonction = (n) => /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(n?.type);

function estValidation(n) {
    if (n.type !== "CallExpression") return false;
    const nom = nomPropriete(n.callee);
    if (nom === "safeParse" || nom === "safeParseAsync" || nom === "constructEvent") return true;
    return nom === "parse" && SCHEMAS_SANS_ECHEC.has(n.callee.object.name);
}

function contient(sourceCode, noeud, test) {
    if (test(noeud)) return true;
    return (sourceCode.visitorKeys[noeud.type] ?? []).some((cle) =>
        [noeud[cle]].flat().some((enfant) => enfant && contient(sourceCode, enfant, test)));
}

/** Vrai si la variable, ou une variable calculée à partir d’elle, est passée à safeParse. */
function variableValidee(sourceCode, variable, vues = new Set()) {
    if (vues.has(variable)) return false;
    vues.add(variable);
    return variable.references.some(({identifier}) => {
        for (let n = identifier, p = n.parent; p && !estFonction(p); n = p, p = p.parent) {
            if (estValidation(p) && p.arguments.includes(n)) return true;
            if (p.type === "VariableDeclarator" && p.init === n) {
                return sourceCode.getDeclaredVariables(p).some((v) => variableValidee(sourceCode, v, vues));
            }
        }
        return false;
    });
}

const aDirective = (corps, valeur) => corps?.some?.((n) =>
    n.type === "ExpressionStatement" && n.directive === valeur);

/** Fonctions exportées d’un module : [nom, nœud]. */
function exportations(programme, sourceCode) {
    const resultat = [];
    const portee = sourceCode.scopeManager.scopes.find((s) => s.type === "module");
    const resoudre = (nom) => {
        const def = portee?.set.get(nom)?.defs[0]?.node;
        return estFonction(def) ? def : def?.init;
    };
    const ajouter = (nom, n) => {
        if (n?.type === "Identifier") n = resoudre(n.name);
        if (estFonction(n)) resultat.push([nom, n]);
    };
    for (const n of programme.body) {
        if (n.type === "ExportDefaultDeclaration") ajouter("default", n.declaration);
        if (n.type !== "ExportNamedDeclaration") continue;
        if (n.declaration?.type === "FunctionDeclaration") ajouter(n.declaration.id.name, n.declaration);
        for (const d of n.declaration?.declarations ?? []) ajouter(d.id.name, d.init);
        if (!n.source) for (const s of n.specifiers) ajouter(s.exported.name, s.local);
    }
    return resultat;
}

const regle = (message, create) => ({meta: {type: "problem", schema: [], messages: {a3: message}}, create});

const validerEntrees = regle("A3 : {{quoi}} doit être validé avec safeParse (schéma dans src/lib/validation/).", (context) => {
    const {sourceCode, filename} = context;
    const signaler = (node, quoi) => context.report({node, messageId: "a3", data: {quoi}});
    const verifierAction = (fn, nom) => {
        for (const v of sourceCode.getDeclaredVariables(fn)) {
            const def = v.defs[0];
            // _previousState de useActionState n’est pas utilisé : rien à valider.
            if (def?.type !== "Parameter" || v.references.length === 0) continue;
            if (!variableValidee(sourceCode, v)) signaler(def.name, `le paramètre « ${v.name} » de l’action « ${nom} »`);
        }
    };
    const verifierCorps = (fn, quoi) => {
        if (fn.params.length && !contient(sourceCode, fn.body, estValidation)) signaler(fn, quoi);
    };
    return {
        Program(programme) {
            const exp = exportations(programme, sourceCode);
            if (aDirective(programme.body, "use server")) exp.forEach(([nom, fn]) => verifierAction(fn, nom));
            if (/[\\/]route\.ts$/.test(filename)) {
                exp.filter(([nom]) => METHODES_HTTP.has(nom))
                    .forEach(([nom, fn]) => verifierCorps(fn, `ce que reçoit la route ${nom}`));
            }
            if (/[\\/](page|layout)\.tsx$/.test(filename)) {
                const defaut = exp.find(([nom]) => nom === "default")?.[1];
                const texte = defaut?.params[0] ? sourceCode.getText(defaut) : "";
                if (/\b(params|searchParams)\b/.test(texte)) verifierCorps(defaut, "params / searchParams de la page");
            }
        },
        ":function"(fn) {
            if (aDirective(fn.body.body, "use server")) verifierAction(fn, fn.id?.name ?? "anonyme");
        },
    };
});

const sansConversion = regle("A3 : pas de {{nom}}() sur une donnée reçue ; utiliser un schéma Zod.", (context) => ({
    CallExpression(n) {
        const nom = n.callee.name ?? (n.callee.object?.name === "Number" ? nomPropriete(n.callee) : undefined);
        if (["Number", "parseInt", "parseFloat"].includes(nom)) context.report({node: n, messageId: "a3", data: {nom}});
    },
}));

const sansAs = regle("A3 : pas de « as Type » ; partir de unknown et valider avec Zod.", (context) => ({
    TSAsExpression(n) {
        const type = n.typeAnnotation;
        if (type.type === "TSUnknownKeyword" || type.typeName?.name === "const") return;
        context.report({node: n, messageId: "a3"});
    },
}));

const envValide = regle("A3 : lire les variables d’environnement par src/lib/env.ts, pas process.env.", (context) => ({
    "MemberExpression[object.name='process'][property.name='env']"(n) {
        if (n.parent.object === n && ENV_PERMISES.has(nomPropriete(n.parent))) return;
        context.report({node: n, messageId: "a3"});
    },
}));

const schemasRanges = regle("A3 : déclarer les schémas Zod dans src/lib/validation/.", (context) => ({
    "CallExpression[callee.object.name='z']"(n) {
        if (["object", "strictObject", "looseObject"].includes(nomPropriete(n.callee))) context.report({node: n, messageId: "a3"});
    },
}));

// parse lance une exception, donc une erreur 500.
const safeParse = regle("A3 : utiliser safeParse ; parse lance une exception (erreur 500).", (context) => ({
    "CallExpression[callee.property.name=/^parse(Async)?$/]"(n) {
        const objet = n.callee.object;
        const schema = /^schema/i.test(objet.name ?? "") || context.sourceCode.getText(objet).startsWith("z.");
        if (schema && !SCHEMAS_SANS_ECHEC.has(objet.name)) context.report({node: n, messageId: "a3"});
    },
}));

const sansAssignationMasse = regle("A3 : assignation de masse ; n’écrire dans la base que resultat.data.", (context) => {
    const brut = (n) => {
        if (n.type === "AwaitExpression") return brut(n.argument);
        if (n.type === "Identifier") return /^(body|corps|formData|input|entree|payload)$/i.test(n.name);
        if (n.type !== "CallExpression") return false;
        return nomPropriete(n.callee) === "json"
            || context.sourceCode.getText(n.callee) === "Object.fromEntries";
    };
    return {
        "Property[key.name=/^(data|create|update)$/]"({value}) {
            const suspects = value.type === "ObjectExpression"
                ? value.properties.filter((p) => p.type === "SpreadElement").map((p) => p.argument) : [value];
            suspects.filter(brut).forEach((node) => context.report({node, messageId: "a3"}));
        },
    };
});

const rules = {
    "valider-entrees": validerEntrees,
    "sans-conversion": sansConversion,
    "sans-as": sansAs,
    "env-valide": envValide,
    "schemas-ranges": schemasRanges,
    "safe-parse": safeParse,
    "sans-assignation-masse": sansAssignationMasse,
};

const configA3 = [
    {
        files: ["src/{app,actions,lib}/**/*.{ts,tsx}", "src/*.ts"],
        ignores: ["src/lib/validation/**", "src/lib/env.ts", "**/*.test.ts"],
        plugins: {a3: {rules}},
        rules: Object.fromEntries(Object.keys(rules).map((nom) => [`a3/${nom}`, "error"])),
    },
];

export default configA3;

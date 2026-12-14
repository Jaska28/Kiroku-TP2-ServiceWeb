// Hook Claude Code (.claude/settings.json) : vérifie l’exigence A3.
// - après Edit/Write : le fichier modifié ;
// - à la fin d’un tour (Stop) : tous les fichiers modifiés depuis le dernier commit.
// Code de sortie 2 : les erreurs (stderr) sont renvoyées à Claude, qui doit les corriger.
import {execFileSync} from "node:child_process";
import {existsSync, readFileSync} from "node:fs";
import path from "node:path";
import {ESLint} from "eslint";

const racine = path.resolve(import.meta.dirname, "..");
const entree = JSON.parse(readFileSync(0, "utf8") || "{}");

// Un seul rappel par tour, pour ne jamais boucler.
if (entree.stop_hook_active) process.exit(0);

const git = (...args) => execFileSync("git", args, {cwd: racine, encoding: "utf8"}).split("\0");
const fichiers = entree.tool_input?.file_path
    ? [entree.tool_input.file_path]
    : [...git("diff", "--name-only", "-z", "HEAD"), ...git("ls-files", "-o", "--exclude-standard", "-z")];

const cibles = fichiers
    .map((f) => path.resolve(racine, f))
    .filter((f) => f.startsWith(path.join(racine, "src") + path.sep) && /\.tsx?$/.test(f) && existsSync(f));
if (cibles.length === 0) process.exit(0);

const resultats = await new ESLint({cwd: racine}).lintFiles(cibles);
const erreurs = resultats.flatMap((r) => r.messages
    .filter((m) => m.ruleId?.startsWith("a3/"))
    .map((m) => `${path.relative(racine, r.filePath)}:${m.line} ${m.message} [${m.ruleId}]`));

if (erreurs.length) {
    console.error(`Exigence A3 (Zod) non respectée :\n${erreurs.join("\n")}`);
    process.exit(2);
}

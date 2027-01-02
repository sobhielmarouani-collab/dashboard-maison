// Remplace le module « cloudflare:workers », absent hors de Cloudflare, pour pouvoir tester le code du serveur avec Node.
export async function resolve(spec, ctx, next) {
  if (spec === "cloudflare:workers") return { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}}", shortCircuit: true };
  return next(spec, ctx);
}

// Variante de recette (base exigée inscrite dans le code) : pour faire passer à son code les tests du chemin général,
// le lanceur demande de neutraliser cette seule constante. Rien d'autre n'est changé ; l'absence de la ligne attendue est une erreur.
let neutre = false;
export async function initialize(donnees) { neutre = !!donnees?.baseExigeeNeutre; }
export async function load(url, ctx, next) {
  const r = await next(url, ctx);
  if (!neutre || !url.endsWith("/src/essai-recette.js")) return r;
  const texte = String(r.source), motif = /^export const BASE_EXIGEE = "[a-z0-9-]+";$/m;
  if (!motif.test(texte)) throw new Error("Neutralisation demandée, mais la ligne BASE_EXIGEE attendue est introuvable.");
  return { ...r, source: texte.replace(motif, "export const BASE_EXIGEE = null;"), shortCircuit: true };
}

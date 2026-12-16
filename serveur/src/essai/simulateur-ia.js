// IA simulée de SIGMA TEST (lot L4).
// Toute requête vers l'API de messages d'Anthropic est servie ici, dans l'isolat,
// à partir du seul corps reçu. Rien n'est transmis au réseau.

export const ADRESSE_MESSAGES = "https://api.anthropic.com/v1/messages";
// Valeur publique et non secrète : elle permet au client d'IA de se construire
// dans le Worker d'essai. La garde refuse toute autre valeur.
export const CLE_SIMULEE = "simulation-sigma-test-sans-valeur";
export const MODELE_SIMULE = "sigma-test-simulation";
const PREFIXE = "[Simulation]";

// Comportement réel → comportement simulé. Un marqueur [SIM:…] dans la phrase
// de recette choisit le cas ; sans marqueur, la réponse est composée normalement.
export const CAS_SIMULES = Object.freeze({
  "fin": { stop_reason: "end_turn" },
  "outil": { stop_reason: "tool_use" },
  "refus": { stop_reason: "refusal" },
  "limite": { stop_reason: "max_tokens" },
  "vide": { stop_reason: "end_turn", vide: true },
  "erreur-400": { statut: 400, type: "invalid_request_error" },
  "erreur-401": { statut: 401, type: "authentication_error" },
  "erreur-403": { statut: 403, type: "permission_error" },
  "erreur-429": { statut: 429, type: "rate_limit_error" },
  "erreur-500": { statut: 500, type: "api_error" },
  "erreur-529": { statut: 529, type: "overloaded_error" },
});

const FONCTIONS_EXCLUES = [
  [/briefing/i, "Le briefing est indisponible en recette."],
  [/analytique|factures?|d[ée]penses?/i, "La lecture des factures et de l’analytique est indisponible en recette."],
];

const court = (texte, n) => {
  const t = String(texte ?? "").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
};

const texteDe = (contenu) => typeof contenu === "string" ? contenu
  : Array.isArray(contenu) ? contenu.filter((b) => b?.type === "text").map((b) => b.text).join("\n") : "";

function decouper(texte) {
  const etat = /<etat_dashboard\b[^>]*>([\s\S]*?)<\/etat_dashboard>/.exec(texte)?.[1] ?? "";
  const phrase = texte.replace(/<etat_dashboard\b[\s\S]*?<\/etat_dashboard>/g, "")
    .replace(/<avis_internes_non_lus>[\s\S]*?<\/avis_internes_non_lus>/g, "").trim();
  return { etat, phrase };
}

let compteur = 0;
const identifiant = (prefixe) => `${prefixe}_simulation_${Date.now().toString(36)}_${(++compteur).toString(36)}`;

function message(corps, contenu, stop_reason, tailleCorps) {
  const sortie = contenu.reduce((n, b) => n + JSON.stringify(b).length, 0);
  return {
    id: identifiant("msg"), type: "message", role: "assistant", model: MODELE_SIMULE,
    content: contenu, stop_reason, stop_sequence: null,
    usage: {
      input_tokens: Math.ceil(tailleCorps / 4), output_tokens: Math.ceil(sortie / 4),
      cache_creation_input_tokens: 0, cache_read_input_tokens: 0,
    },
  };
}

function erreur({ statut, type }) {
  return Response.json(
    { type: "error", error: { type, message: `${PREFIXE} erreur ${statut} simulée` } },
    { status: statut, headers: { "request-id": identifiant("req"), "x-should-retry": "false" } },
  );
}

// Compose une réponse à partir du corps de la requête, sans autre source.
export function composerReponse(corps, tailleCorps = 0) {
  const messages = Array.isArray(corps?.messages) ? corps.messages : [];
  const dernier = messages.at(-1);
  const outils = new Set((Array.isArray(corps?.tools) ? corps.tools : []).map((o) => o?.name));

  // Retour d'outils : la simulation résume ce que les outils ont rendu.
  const retours = Array.isArray(dernier?.content) ? dernier.content.filter((b) => b?.type === "tool_result") : [];
  if (retours.length) {
    const resume = retours.map((r) => court(typeof r.content === "string" ? r.content : texteDe(r.content), 240)).join(" | ");
    return { corps: message(corps, [{ type: "text", text: `${PREFIXE} D'après les outils : ${resume}` }], "end_turn", tailleCorps) };
  }

  const { etat, phrase } = decouper(texteDe(dernier?.content));
  const marqueur = /\[SIM:([a-z0-9-]+)\]/i.exec(phrase)?.[1]?.toLowerCase();
  const cas = marqueur && CAS_SIMULES[marqueur];
  if (cas?.statut) return { erreur: cas };
  if (cas?.stop_reason === "refusal") return { corps: message(corps, [], "refusal", tailleCorps) };
  if (cas?.vide) return { corps: message(corps, [], "end_turn", tailleCorps) };
  if (cas?.stop_reason === "max_tokens") {
    return { corps: message(corps, [{ type: "text", text: `${PREFIXE} Réponse interrompue par la limite` }], "max_tokens", tailleCorps) };
  }

  const exclusion = FONCTIONS_EXCLUES.find(([motif]) => motif.test(phrase));
  if (exclusion) {
    return { corps: message(corps, [{ type: "text", text: `${PREFIXE} ${exclusion[1]}` }], "end_turn", tailleCorps) };
  }

  const outil = "lire_taches_equipe";
  if (/t[âa]ches?/i.test(phrase) && outils.has(outil) && cas?.stop_reason !== "end_turn") {
    return { corps: message(corps, [
      { type: "text", text: `${PREFIXE} Je consulte ${outil}.` },
      { type: "tool_use", id: identifiant("toolu"), name: outil, input: {} },
    ], "tool_use", tailleCorps) };
  }

  const lignesEtat = etat.split("\n").filter((l) => l.trim()).length;
  const texte = `${PREFIXE} Réponse simulée à « ${court(phrase, 160)} ». ` +
    `État reçu : ${lignesEtat} ligne${lignesEtat > 1 ? "s" : ""}${etat.trim() ? ` (« ${court(etat, 200)} »)` : ""}. ` +
    `Outils proposés : ${outils.size}.`;
  return { corps: message(corps, [{ type: "text", text: texte }], "end_turn", tailleCorps) };
}

// Point d'appel de la garde : renvoie une réponse HTTP au format de l'API.
export function repondreSimulation(texteCorps) {
  let corps;
  try {
    corps = JSON.parse(texteCorps);
  } catch {
    return erreur({ statut: 400, type: "invalid_request_error" });
  }
  const r = composerReponse(corps, texteCorps.length);
  if (r.erreur) return erreur(r.erreur);
  return Response.json(r.corps, { headers: { "request-id": identifiant("req") } });
}

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const baseEssai = process.env.SIGMA_BASE_BANC ?? "principal";

const source = await readFile(process.argv[2], "utf8");
const crochet = "return repondreSimulation(brut);";
assert.equal(source.split(crochet).length, 2, "point de capture unique dans la garde du Worker construit");
const worker = source.replace(crochet, "return capturerR5(brut);")
  .replace(/\b(entree_essai_default) as default\b/, "$1 as original");
assert.doesNotMatch(worker, /\bentree_essai_default as default\b/);

const origine = "https://sigma-test.sobhi-elmarouani.workers.dev";
const direction = "direction@example.invalid";
const jeton = "TRACEUR-EXCLU-SESSION-R5";
const empreinte = createHash("sha256").update(jeton).digest("hex");
const pdf = Buffer.from("%PDF-1.4\nTRACEUR-COUVERT-PDF-R5\n%%EOF").toString("base64");

const script = worker + `
let messagesR5 = [];
function capturerR5(brut) {
  const corps = JSON.parse(brut);
  messagesR5.push(corps);
  const utilisations = corps.messages.at(-1)?.content;
  if (corps.tool_choice?.name === "enregistrer_facture") {
    return Response.json({ content: [{ type: "tool_use", id: "facture_fictive", name: corps.tool_choice.name,
      input: { lisible: false } }], stop_reason: "tool_use", usage: { input_tokens: 0, output_tokens: 0 } });
  }
  if (typeof utilisations === "string" && utilisations.includes("SONDE-TOUS-OUTILS")) {
    return Response.json({ content: corps.tools.map(({ name }, i) => ({
      type: "tool_use", id: "outil_" + i, name, input: {},
    })), stop_reason: "tool_use", usage: { input_tokens: 0, output_tokens: 0 } });
  }
  return repondreSimulation(brut);
}

export class CoffreR5 extends Coffre3 {
  constructor(ctx, env) {
    super(ctx, env);
    this.releves = [];
    const sql = this.sql;
    this.sql = { exec: (instruction, ...argumentsSql) => {
      const phrase = instruction.replace(/\\s+/g, " ").trim();
      const reglage = /FROM reglages WHERE cle =/i.test(phrase) ? argumentsSql[0] : undefined;
      this.releves.push({ phrase, ...(reglage ? { reglage } : {}) });
      return sql.exec(instruction, ...argumentsSql);
    } };
  }
  preparer(email, empreinte, cas) {
    const jour = aujourdhuiParis();
    const veille = new Date(Date.now() - 172800000).toISOString().slice(0, 10);
    this.creerSession(empreinte, email, Date.now() + 600000);
    this.ecrirePartage("chantiers", JSON.stringify([
      { id: "chantier-fictif", nom: "TRACEUR-COUVERT-CHANTIER", lieu: "Lieu fictif", statut: "en_cours" },
    ]), email);
    this.sql.exec("INSERT INTO taches (texte,auteur,pour,cree,modifie) VALUES ('TRACEUR-COUVERT-TACHE',?,?,0,0)", email, email);
    this.sql.exec("INSERT INTO avis (pour,quand,texte) VALUES (?,0,'TRACEUR-COUVERT-AVIS')", email);
    this.ecrireBriefing(email, veille, "TRACEUR-COUVERT-VEILLE", "regles", "[]", "[]");
    if (cas === "refaire" || cas === "assistant") {
      this.ecrireBriefing(email, jour, "TRACEUR-COUVERT-BRIEFING", "regles", "[]", "[]");
    }
    this.ecrireReglage("proactif:programme:reglages", JSON.stringify({
      actif: true, utilisateurs: { [email]: { heure: "00:00", jours: [0,1,2,3,4,5,6], feries: true } },
    }));
    this.ecrireReglage("alertes:dernier", "TRACEUR-EXCLU-REGLAGE");
    this.ecrireReglage("proactif:programme:journal", "TRACEUR-EXCLU-JOURNAL");
    this.noterConso(jour, "TRACEUR-EXCLU-CONSO", 1, 0, 0);
    this.releves.length = 0;
  }
  relever() { return this.releves; }
}

export default {
  async fetch(requete, env, ctx) {
    const { cas, pdf, empreinte, jeton } = await requete.json();
    messagesR5 = [];
    const namespace = env.COFFRE;
    const coffre = namespace.get(namespace.idFromName(cas));
    const email = "${direction}";
    await coffre.preparer(email, empreinte, cas);
    const vue = { COFFRE: { idFromName: () => namespace.idFromName(cas), get: (id) => namespace.get(id) },
      ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
      MODE_TEST: "1", BASE_ESSAI: ${JSON.stringify(baseEssai)}, ORIGINES_AUTORISEES: "${origine}",
      ADRESSES_AUTORISEES: email };
    const modeFictif = { ...vue, ANTHROPIC_API_KEY: CLE_SIMULEE };
    const compte = await compteDe(vue, coffre, email);
    let resultat;
    if (cas === "assistant") {
      const r = await entree_essai_default.fetch(new Request("${origine}/assistant", {
        method: "POST", headers: { Origin: "${origine}", Authorization: "Bearer " + jeton },
        body: JSON.stringify({ phrase: "SONDE-TOUS-OUTILS", etat: "TRACEUR-EXCLU-NAVIGATEUR",
          historique: [{ role: "user", content: "TRACEUR-EXCLU-HISTORIQUE" }] }),
      }), vue, ctx);
      resultat = r.status;
    } else if (cas === "briefing" || cas === "refaire") {
      const b = await briefingDuJour(modeFictif, coffre, compte, { refaire: cas === "refaire" });
      resultat = b.redige_par;
    } else if (cas === "programme") {
      resultat = (await traitementProgramme(modeFictif, coffre))?.etat;
    } else if (cas === "facture") {
      try { await agirAnalytique(modeFictif, coffre, compte, { action: "importer", nom: "fictive.pdf", pdf }); }
      catch (e) { resultat = e.statut ?? e.status; }
    }
    return Response.json({ resultat, messages: messagesR5, sql: await coffre.relever() });
  },
};
`;

let sorties = 0;
const banc = new Miniflare(convertV4MiniflareOptions({
  modules: true, script, compatibilityDate: "2026-11-01",
  durableObjects: { COFFRE: { className: "CoffreR5", useSQLite: true } },
  outboundService: { node: () => { sorties++; return new Response(null, { status: 502 }); } },
}));

const orchestration = /^(?:SELECT email FROM sessions WHERE empreinte = \? AND expire > \?|SELECT quand FROM demandes WHERE email = \? ORDER BY quand ASC|SELECT COALESCE\(SUM\(nombre\), 0\) AS nombre, COALESCE\(SUM\(entree\), 0\) AS entree FROM conso WHERE type = \? AND jour >= \?)$/i;
const tablesTechniques = /\b(?:sessions|demandes|conso|propositions|agenda_google|l5_seances|l5_attentes|l5_morceaux)\b/i;

try {
  for (const cas of ["assistant", "briefing", "refaire", "programme", "facture"]) {
    const r = await banc.dispatchFetch(origine + "/_banc-r5", {
      method: "POST", body: JSON.stringify({ cas, pdf, empreinte, jeton }),
    });
    const texte = await r.text();
    assert.equal(r.status, 200, texte);
    const { resultat, messages, sql } = JSON.parse(texte);
    const iaCoupee = cas === "assistant" && baseEssai === "recette-lot-b";
    const attendu = { assistant: iaCoupee ? 503 : 200, briefing: "ia", refaire: "ia", programme: "ok", facture: 422 };
    assert.equal(resultat, attendu[cas], `${cas} : ${texte.slice(0, 350)}`);
    assert.equal(messages.length, iaCoupee ? 0 : cas === "assistant" ? 2 : 1, cas);
    if (iaCoupee) {
      assert.ok(sql.every(({ phrase }) => /^SELECT email FROM sessions\b/i.test(phrase)), texte);
      console.log("R5 — Base des lots A et B : assistant coupé, aucune donnée lue ni transmise.");
      continue;
    }
    const capture = JSON.stringify(messages);
    assert.doesNotMatch(capture, /TRACEUR-EXCLU/i, cas);
    if (cas === "assistant") {
      const outils = messages[0].tools.map(({ name }) => name).sort();
      const retour = messages[1].messages.at(-1).content;
      assert.deepEqual(retour.map(({ tool_use_id }) => Number(tool_use_id.slice(6))).sort((a, b) => a - b),
        outils.map((_, i) => i));
      console.log("R5 outils assistant : " + outils.join(", "));
      assert.match(capture, /TRACEUR-COUVERT-(AVIS|TACHE)/);
    } else if (cas === "facture") {
      const document = messages[0].messages[0].content.find((bloc) => bloc.type === "document");
      assert.equal(document.source.data, pdf);
      assert.match(capture, /TRACEUR-COUVERT-CHANTIER/);
    } else {
      assert.match(capture, /TRACEUR-COUVERT-TACHE/);
      assert.match(capture, /TRACEUR-COUVERT-VEILLE/);
    }
    const lectures = sql.filter(({ phrase }) => /^SELECT\b/i.test(phrase));
    const techniques = lectures.filter(({ phrase, reglage }) => orchestration.test(phrase) ||
      /^proactif:programme:(?:journal|essais:)/.test(reglage ?? ""));
    const donnees = lectures.filter((ligne) => !techniques.includes(ligne));
    assert.ok(donnees.length > 0, cas);
    for (const { phrase, reglage } of donnees) {
      assert.doesNotMatch(phrase, tablesTechniques, `${cas} : ${phrase}`);
      assert.notEqual(reglage, "alertes:dernier", cas);
    }
    console.log("R5 SQL " + cas + " — données " + JSON.stringify(donnees));
    console.log("R5 SQL " + cas + " — contrôle de session, quota et orchestration " + JSON.stringify(techniques));
  }
  assert.equal(sorties, 0);
  console.log("R5 — cinq parcours du Worker construit, corps capturés et relevés SQL validés. Aucune sortie réseau réelle.");
} finally {
  await banc.dispose();
}

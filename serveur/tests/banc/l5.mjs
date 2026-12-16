import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const worker = await readFile(process.argv[2], "utf8");
const corps = JSON.stringify({ messages: [{ role: "user", content: "Recette fictive é" }] });
const empreinte = (valeur) => createHash("sha256").update(valeur).digest("hex");
const jeton = "autorisation-fictive-l5";
const contexte = {
  id: "demande", seance: "seance-fictive", session: "session-fictive",
  proprietaire: "direction@example.invalid", empreinte: empreinte(corps),
};

const bancScript = `
import { Coffre, remettreReservationL5 } from "./worker.js";
export class CoffreBanc extends Coffre {
  async preparer(contexte, jetonHache, corps) {
    await this.reserverL5(contexte, "");
    const fin = Date.now() + 60_000;
    this.sql.exec("INSERT INTO l5_seances VALUES (?, ?, ?, ?, 1, 0, 1)",
      contexte.seance, contexte.proprietaire, contexte.session, fin);
    const octets = new TextEncoder().encode(corps);
    this.sql.exec("INSERT INTO l5_attentes VALUES (?, ?, ?, ?, 2, ?, ?, 'confirmee')",
      contexte.id, contexte.seance, fin, contexte.empreinte, octets.length, jetonHache);
    const coupure = octets.indexOf(195) + 1;
    this.sql.exec("INSERT INTO l5_morceaux VALUES (?, 0, ?), (?, 1, ?)",
      contexte.id, octets.slice(0, coupure).buffer, contexte.id, octets.slice(coupure).buffer);
  }
  modifier(contexte, cas) {
    if (cas === "modifie") {
      const ligne = this.sql.exec("SELECT contenu FROM l5_morceaux WHERE attente = ? AND position = 0", contexte.id).one();
      const octets = new Uint8Array(ligne.contenu);
      octets[0] = 91;
      this.sql.exec("UPDATE l5_morceaux SET contenu = ? WHERE attente = ? AND position = 0", octets.buffer, contexte.id);
    }
    if (cas === "expire") this.sql.exec("UPDATE l5_attentes SET echeance = 0 WHERE id = ?", contexte.id);
    if (cas === "plafond") this.sql.exec("UPDATE l5_seances SET compteur = 1 WHERE id = ?", contexte.seance);
    if (cas === "change") this.sql.exec("UPDATE l5_seances SET active = 0 WHERE id = ?", contexte.seance);
  }
  etat(contexte) {
    return this.sql.exec("SELECT a.etat, a.autorisation IS NULL AS utilisee, s.compteur, (SELECT count(*) FROM l5_morceaux WHERE attente = a.id) AS morceaux FROM l5_attentes a JOIN l5_seances s ON a.seance = s.id WHERE a.id = ?", contexte.id).one();
  }
}

export default {
  async fetch(requete, env) {
    const { contexte, jeton, jetonHache, corps, cas } = await requete.json();
    const base = env.COFFRE.get(env.COFFRE.idFromName(cas));
    await base.preparer(contexte, jetonHache, corps);
    if (cas === "plafond") await base.modifier(contexte, cas);
    const transport = [];
    const coffre = {
      reserverL5: async (contexte, jeton) => {
        const reservee = await base.reserverL5(contexte, jeton);
        if (reservee) await base.modifier(contexte, cas);
        return reservee;
      },
      relireL5: (contexte) => base.relireL5(contexte),
    };
    const envoyer = () => remettreReservationL5(coffre, contexte,
      cas === "jeton" ? "invalide" : jeton, async (corpsRelu) => {
        transport.push(corpsRelu);
        if (cas === "coupure") throw new Error("transport fictif interrompu");
        return { succes: true };
      });
    const resultats = await Promise.allSettled([envoyer(), envoyer()]);
    return Response.json({ resultats, transport, etat: await base.etat(contexte) });
  },
};
`;

let sorties = 0;
const banc = new Miniflare(convertV4MiniflareOptions({
  modules: [
    { type: "ESModule", path: "banc.js", contents: bancScript },
    { type: "ESModule", path: "worker.js", contents: worker },
  ],
  compatibilityDate: "2026-11-01",
  durableObjects: { COFFRE: { className: "CoffreBanc", useSQLite: true } },
  outboundService: { node: () => { sorties++; return new Response(null, { status: 502 }); } },
}));

try {
  const essais = [
    ["succes", [corps], "envoyee", 1, 0, 1],
    ["coupure", [corps], "envoyee", 1, 0, 1],
    ["modifie", [], "rendue", 0, 0, 1],
    ["expire", [], "rendue", 0, 0, 1],
    ["plafond", [], "confirmee", 1, 2, 0],
    ["jeton", [], "confirmee", 0, 2, 0],
    ["change", [], "reservee", 1, 2, 1],
  ];
  for (const [cas, transport, etat, compteur, morceaux, utilisee] of essais) {
    const reponse = await banc.dispatchFetch("https://banc-l5.invalid/", {
      method: "POST",
      body: JSON.stringify({ contexte, jeton, jetonHache: empreinte(jeton), corps, cas }),
    });
    const texte = await reponse.text();
    assert.equal(reponse.status, 200, texte);
    const obtenu = JSON.parse(texte);
    assert.deepEqual(obtenu.transport, transport, cas);
    assert.deepEqual(obtenu.etat, { etat, utilisee, compteur, morceaux }, cas);
    assert.equal(obtenu.resultats.filter((r) => r.status === "rejected").length, cas === "coupure" ? 1 : 0, cas);
    console.log(`L5 — ${cas} : état ${etat}, compteur ${compteur}, envois fictifs ${transport.length}.`);
  }
  assert.equal(sorties, 0);
  console.log("L5 — 7 cas réussis, aucune sortie réseau.");
} finally {
  await banc.dispose();
}

// Chiffres de gestion : le chiffre d'affaires et les devis suivent l'année demandée, l'encours et les retards les prennent toutes.
import assert from "node:assert/strict";
import { resumeProgbat } from "../src/progbat.js";

const cetteAnnee = new Date().getFullYear(), avant = cetteAnnee - 1;
const facture = (id, documentDate, montant, plus = {}) => ({ id, type: "bill", validated: true, status: 0, documentDate, dueDate: `${avant}-12-01`, clientName: "[ESSAI] Client", netTotal: montant, atiTotal: montant * 1.2, toBePaid: montant * 1.2, ...plus });
const listes = {
  bills: [
    facture(1, `${cetteAnnee}-01-01`, 100, { dueDate: "2999-01-01" }), facture(2, `${avant}-12-31`, 1000), facture(3, `${avant}-06-01`, 5000, { status: 1 }),
    facture(4, `${avant - 2}-03-01`, 10), facture(5, `${avant}-05-01`, 7, { validated: false }), facture(6, `${avant}-07-01`, 200, { type: "bill-credit" }),
  ],
  transactions: [{ checking: [{ docId: 2, amount: 200, docType: "bill" }] }],
  quotes: [{ status: 1, documentDate: `${avant}-11-02`, statusDate: `${avant}-12-02`, code: "D1", dealNetTotal: 900 }, { status: 6, documentDate: `${cetteAnnee}-01-01`, code: "D2", dealNetTotal: 50 }],
  yards: [],
};
globalThis.fetch = async (url, { method }) => { assert.equal(method, "GET"); return Response.json(listes[new URL(url).pathname.split("/").pop()]); };

const lire = (annee) => resumeProgbat({ PROGBAT_JETON: "factice" }, { annee });
const a = await lire(avant), c = await lire(String(cetteAnnee));
assert.deepEqual([a.annee, a.ca, a.mois[11], a.factures_retenues, a.devis.acceptes, a.devis.en_attente], [avant, 5800, 1000, 3, 900, 0]);
assert.deepEqual([c.annee, c.ca, c.mois[0], c.factures_retenues, c.devis.acceptes, c.devis.en_attente], [cetteAnnee, 100, 100, 1, 0, 1]);
// 120 + (1200 - 200) + 12 - 240 ; la facture soldée et le brouillon ne comptent pas
for (const r of [a, c]) assert.deepEqual([r.encours, r.encours_nombre, r.retard, r.retard_nombre], [892, 3, 772, 2], `encours vu depuis ${r.annee}`);
// une facture soldée, relue pour une année, l'est aussitôt pour l'autre
const plusTard = Date.now() + 30_000; Date.now = () => plusTard;
listes.bills[1].status = 1;
assert.equal((await resumeProgbat({ PROGBAT_JETON: "factice" }, { annee: cetteAnnee, forcer: true })).encours, -108);
assert.equal((await lire(avant)).encours, -108, "même encours vu depuis l'autre année");
console.log("Chiffres ProGBat par année : réussi.");

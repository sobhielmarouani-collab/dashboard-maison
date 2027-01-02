// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
import assert from "node:assert/strict";
const A = await import(new URL("../src/agenda.js", import.meta.url).href);
const demain = new Date(Date.now() + 86400000).toISOString().slice(0, 10), loin = new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10);
let p = A.preparerEvenement({ titre: "Réunion de chantier", debut: demain + "T08:30", fin: demain + "T09:30", lieu: "Ville-Essai", repeter: "semaine", jusqu: loin });
assert.equal(p.type, "exterieur"); assert.equal(p.repeter, "semaine"); assert.match(p.resume, /chaque semaine jusqu'au/);
p = A.preparerEvenement({ titre: "Point", debut: demain + "T10:00", lieu: "" }); assert.equal(p.type, "bureau"); assert.equal(p.repeter, "");
p = A.preparerEvenement({ titre: "Point", debut: demain + "T10:00", lieu: "Bureau", type: "exterieur" }); assert.equal(p.type, "exterieur");
assert.throws(() => A.preparerEvenement({ titre: "x", debut: demain + "T10:00", repeter: "semaine", jusqu: demain }), /après le premier/);
assert.throws(() => A.preparerEvenement({ titre: "x", debut: demain + "T10:00", repeter: "semaine", jusqu: "2099-01-01" }), /un an au plus/);
assert.throws(() => A.preparerEvenement({ titre: "x", debut: "2020-01-01T10:00" }), /déjà passée/);
A.preparerEvenement({ titre: "x", debut: "2020-01-01T10:00" }, { passeAdmis: true });
// création, modification, suppression : requêtes envoyées à Google
const vus = []; const coffre = { porteeAgenda: async () => "https://www.googleapis.com/auth/calendar.events", lireAgenda: async () => null };
globalThis.fetch = async (u, o = {}) => { vus.push({ u: String(u), m: o.method || "GET", b: o.body ? JSON.parse(o.body) : null });
  if (String(u).includes("fields=recurringEventId")) return new Response(JSON.stringify({ recurringEventId: "serie12345" }));
  return new Response(JSON.stringify({ id: "abc12345", htmlLink: "x", access_token: "t", expires_in: 3600 }), { status: 200 }); };
console.log("préparation OK");

// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Les refus côté serveur, profil par profil, vérifiés par des « assert » : idées, photos, gestion analytique,
// tâches, briefing refait, nombre de chantiers d'un chef. Les tests idees, photos, analytique, suivi-taches et
// briefing affichent ces refus sans les vérifier : ce fichier échoue si l'un d'eux disparaît.
import assert from "node:assert/strict";
const R = new URL("../src/", import.meta.url).href;
const refuse = (statut) => (e) => e.statut === statut;
const sansAppel = () => { throw new Error("aucun appel réseau attendu dans ce test"); };
globalThis.fetch = sansAppel;

// --- idées : seule la direction donne une suite ; chacun ne retire que la sienne, tant qu'elle est « nouvelle »
{
  const { listerIdees, agirIdee } = await import(R + "idees.js");
  let T = [], n = 0;
  const coffre = { listerIdees: (a) => T.filter((l) => !a || l.auteur === a), lireIdee: (i) => T.find((l) => l.id === i) || null, creerIdee: (a, nom, t) => { T.push({ id: ++n, auteur: a, auteur_nom: nom, texte: t, quand: 1, etat: "nouvelle" }); }, etatIdee: (i, e) => { T.find((l) => l.id === i).etat = e; }, supprimerIdee: (i) => { T = T.filter((l) => l.id !== i); } };
  const dir = { email: "d@x", nom: "", droits: { administration: true } }, a = { email: "a@x", nom: "A", droits: {} }, b = { email: "b@x", nom: "B", droits: {} };
  await agirIdee(coffre, a, { action: "creer", texte: "Idée <b>une</b>" });
  await agirIdee(coffre, b, { action: "creer", texte: "Idée deux" });
  assert.ok(!/[<>]/.test(T[0].texte), "balises retirées du texte");
  await assert.rejects(agirIdee(coffre, a, { action: "creer", texte: " " }), refuse(400));
  assert.deepEqual((await listerIdees(coffre, a)).idees.map((i) => i.id), [1], "chacun ne voit que ses idées");
  assert.equal((await listerIdees(coffre, dir)).idees.length, 2);
  await assert.rejects(agirIdee(coffre, a, { action: "etat", id: 1, etat: "faite" }), refuse(403), "état réservé à la direction");
  await assert.rejects(agirIdee(coffre, a, { action: "supprimer", id: 2 }), refuse(403), "idée d'un autre");
  await agirIdee(coffre, dir, { action: "etat", id: 1, etat: "retenue" });
  await assert.rejects(agirIdee(coffre, a, { action: "supprimer", id: 1 }), refuse(403), "idée déjà retenue");
  assert.equal(T.length, 2, "aucune suppression refusée n'a eu lieu");
  await agirIdee(coffre, b, { action: "supprimer", id: 2 });
  assert.deepEqual(T.map((l) => [l.id, l.etat]), [[1, "retenue"]]);
}

// --- photos : droit « chantiers » exigé en lecture et en écriture ; seules les images sûres sont gardées
{
  const { lirePhotos, ecrirePhoto } = await import(R + "partage.js");
  const F = {}; let ecrit = 0;
  const coffre = { lirePartage: (c) => (c === "chantiers" ? { valeur: JSON.stringify([{ id: "aaaaaa11", nom: "A" }]), modifie: 1 } : null), lirePhotos: (ids) => Object.fromEntries(ids.filter((i) => F[i]).map((i) => [i, F[i]])), ecrirePhoto: (i, d) => { F[i] = d; ecrit++; }, supprimerPhoto: (i) => { delete F[i]; } };
  const cond = { email: "c@x", profil: "conducteur", droits: { chantiers: true }, chantiers: null }, sec = { email: "s@x", profil: "secretaire", droits: {}, chantiers: null };
  const img = "data:image/jpeg;base64,AAAA";
  assert.deepEqual(await ecrirePhoto(coffre, cond, { id: "aaaaaa11", image: img }), { ok: true });
  await assert.rejects(ecrirePhoto(coffre, sec, { id: "aaaaaa11", image: img }), refuse(403));
  await assert.rejects(lirePhotos(coffre, sec, ["aaaaaa11"]), refuse(403), "lecture sans le droit");
  await assert.rejects(ecrirePhoto(coffre, cond, { id: "zzzzzz99", image: img }), refuse(404));
  for (const mauvaise of ["data:image/svg+xml;base64,AAAA", 'data:image/jpeg;base64,AA"><script>', "data:image/jpeg;base64," + "A".repeat(160000)]) await assert.rejects(ecrirePhoto(coffre, cond, { id: "aaaaaa11", image: mauvaise }), refuse(400), mauvaise.slice(0, 30));
  assert.equal(ecrit, 1, "aucune image refusée n'a été enregistrée");
  assert.deepEqual(Object.keys((await lirePhotos(coffre, cond, ["aaaaaa11", "../x"])).photos), ["aaaaaa11"]);
}

// --- gestion analytique : rien sans le droit « finances », ni lecture, ni import, ni PDF, ni historique, ni Sigma
{
  const { lireAnalytique, agirAnalytique, lireOriginal, lireHistorique, analytiquePourSigma } = await import(R + "analytique.js");
  let appels = 0;
  const coffre = new Proxy({}, { get: () => () => { appels++; return null; } });
  const env = { ANTHROPIC_API_KEY: "k" };
  for (const compte of [{ email: "c@x", profil: "conducteur", droits: { chantiers: true } }, { email: "s@x", profil: "secretaire", droits: { facturation: true } }, { email: "k@x", profil: "chef", droits: { chantiers: true }, chantiers: [] }]) {
    await assert.rejects(async () => lireAnalytique(coffre, compte), refuse(403), compte.profil + " lit");
    await assert.rejects(async () => agirAnalytique(env, coffre, compte, { action: "importer", nom: "a.pdf", pdf: "JVBERi0xLjQK" + "A".repeat(200) }), refuse(403), compte.profil + " importe");
    await assert.rejects(async () => agirAnalytique(env, coffre, compte, { action: "chantier", nom: "X" }), refuse(403), compte.profil + " crée une fiche");
    await assert.rejects(async () => lireOriginal(coffre, compte, "f1"), refuse(403), compte.profil + " lit un PDF");
    await assert.rejects(async () => lireHistorique(coffre, compte, "f1"), refuse(403), compte.profil + " lit l'historique");
    await assert.rejects(async () => analytiquePourSigma(coffre, compte), refuse(403), compte.profil + " par Sigma");
  }
  assert.equal(appels, 0, "le refus arrive avant toute lecture de la base");
}

// --- tâches : seul le destinataire prend en charge et donne l'avancement ; une tâche d'autrui est « introuvable »
{
  const { agirTache } = await import(R + "taches.js");
  let T = [], n = 0;
  const comptes = { "m@x": { email: "m@x", nom: "M", profil: "conducteur" }, "s@x": { email: "s@x", nom: "S", profil: "secretaire" } };
  const coffre = { listerComptes: () => Object.values(comptes).map((c) => ({ ...c, actif: 1, droits: "{}" })), lireCompte: (e) => (comptes[e] ? { ...comptes[e], actif: 1, droits: "{}" } : null),
    listerTaches: (e) => T.filter((t) => !e || t.pour === e || t.auteur === e), lireTache: (i) => T.find((t) => t.id === i) || null,
    envoyerTache(t, _envoi, avis, journal) { this.creerTache(t.texte, t.auteur, t.pour, t.priorite, t.limite, 0, t.genre); if (avis) this.creerAvis(t.pour, avis); if (journal) this.noter?.(t.auteur, journal.action, journal.detail); return "creee"; },
    creerTache: (texte, auteur, pour, priorite, limite, fait = 0) => { T.push({ id: ++n, texte, auteur, pour, priorite, limite, fait, cree: 1, modifie: 1, pris: 0, note: "" }); return n; },
    cocherTache: (i, f) => { T.find((t) => t.id === i).fait = f ? 1 : 0; }, accepterTache: (i) => { T.find((t) => t.id === i).pris = 1; }, noterTache: (i, x) => { T.find((t) => t.id === i).note = x; },
    modifierTache: () => {}, supprimerTache: (i) => { T = T.filter((t) => t.id !== i); }, creerAvis: () => {}, lireAvis: () => [], lireAvisRecents: () => [], marquerAvisLus: () => {}, noter: () => {} };
  const env = { ADRESSES_AUTORISEES: "d@x" };
  const dir = { email: "d@x", nom: "D", profil: "direction", droits: { administration: true } }, max = { email: "m@x", nom: "M", profil: "conducteur", droits: {} }, sec = { email: "s@x", nom: "S", profil: "secretaire", droits: {} };
  await agirTache(env, coffre, dir, { action: "creer", texte: "Tâche fictive", pour: "m@x" });
  assert.equal(T.length, 1);
  await assert.rejects(agirTache(env, coffre, sec, { action: "accepter", id: 1 }), refuse(404), "tâche d'autrui : introuvable");
  await assert.rejects(agirTache(env, coffre, dir, { action: "accepter", id: 1 }), refuse(403), "la direction n'accepte pas à la place du destinataire");
  await assert.rejects(agirTache(env, coffre, sec, { action: "creer", texte: "x", pour: "m@x" }), refuse(403), "la secrétaire ne donne pas de tâche");
  await assert.rejects(agirTache(env, coffre, sec, { action: "supprimer", id: 1 }), (e) => e.statut === 404 || e.statut === 403, "suppression par un tiers");
  assert.equal(T[0].pris, 0); assert.equal(T.length, 1);
  await agirTache(env, coffre, max, { action: "accepter", id: 1 });
  assert.equal(T[0].pris, 1);
}

// --- briefing : trois rédactions par jour et par personne au plus
{
  const { briefingDuJour } = await import(R + "proactif.js");
  const B = {}, Rg = {};
  const coffre = { listerComptes: () => [], lireCompte: () => null, porteeAgenda: () => null, listerTaches: () => [], lireAvis: () => [], lireAvisRecents: () => [], lirePartage: () => null,
    lireReglage: (c) => Rg[c] ?? null, ecrireReglage: (c, v) => { Rg[c] = v; }, lireBriefing: (p, j) => B[p + j] || null, dernierBriefing: () => null, marquerBriefingLu: () => {},
    ecrireBriefing: (p, j, texte, auteur, ind, dep) => { B[p + j] = { pour: p, jour: j, texte, auteur, indisponibles: ind, depuis: dep, cree: 1, lu: 0, versions: (B[p + j]?.versions || 0) + 1 }; }, noterConso: async () => {} };
  globalThis.fetch = async () => ({ json: async () => ({}) });
  const sec = { email: "s@x", nom: "Test", profil: "secretaire", droits: {} };
  const journal = console.log; console.log = () => {};
  try {
    await briefingDuJour({}, coffre, sec);
    await briefingDuJour({}, coffre, sec, { refaire: true });
    await briefingDuJour({}, coffre, sec, { refaire: true });
    await assert.rejects(briefingDuJour({}, coffre, sec, { refaire: true }), refuse(429), "quatrième rédaction refusée");
  } finally { console.log = journal; }
  assert.equal(Object.values(B)[0].versions, 3);
  globalThis.fetch = sansAppel;
}

// --- chef de chantier : vingt chantiers affectés au plus, identifiants propres, sans doublon
{
  const { porteeDe, validerCompte } = await import(R + "comptes.js");
  const ids = Array.from({ length: 30 }, (_, i) => "chantier" + String(i).padStart(4, "0"));
  assert.equal(porteeDe("chef", { _chantiers: ids }).length, 20);
  assert.equal(validerCompte({ ADRESSES_AUTORISEES: "d@x" }, { formulaire: 2, email: "k@example.com", profil: "chef", droits: {}, chantiers: ids }).exceptions._chantiers.length, 20);
  assert.deepEqual(porteeDe("chef", { _chantiers: ["aaaaaa111111", "aaaaaa111111", "AAA", "../x", 7] }), ["aaaaaa111111"]);
  assert.deepEqual(porteeDe("chef", {}), [], "aucun chantier tant que rien n'est affecté");
  assert.throws(() => validerCompte({ ADRESSES_AUTORISEES: "d@example.com" }, { formulaire: 2, email: "D@example.com", profil: "chef", droits: {} }), /propriétaire/);
}
console.log("Refus par profil OK");

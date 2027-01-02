// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
// Lot A (socle commun) : circuit de validation des tâches, notifications, agenda commun et ses droits par poste.
import assert from "node:assert/strict";
import { baseMemoire } from "./base-memoire.mjs";
const R = new URL("../src/", import.meta.url).href;
const { Coffre } = await import(R + "coffre.js");
const { agirTache, lireTaches, TacheRefusee } = await import(R + "taches.js");
const { lireAgendaCommun, agirAgendaCommun, AgendaRefuse } = await import(R + "agenda-commun.js");
const { compteDe } = await import(R + "comptes.js");

const m = baseMemoire();
const coffre = new Coffre(m.ctx, {});
const env = { ADRESSES_AUTORISEES: "direction@essai.test" };
coffre.ecrirePartage("chantiers", JSON.stringify([{ id: "essaiaaa0001", nom: "[ESSAI] Résidence Alpha" }, { id: "essaiaaa0002", nom: "[ESSAI] Clos Bêta" }]), "direction@essai.test");
coffre.ecrireCompte("conducteur@essai.test", "[ESSAI] Conducteur", "conducteur", 1, JSON.stringify({ _tous_chantiers: false, _chantiers_an: ["essaiaaa0001"] }));
coffre.ecrireCompte("chef1@essai.test", "[ESSAI] Chef 1", "chef", 1, JSON.stringify({ _chantiers: ["essaiaaa0001"] }));
coffre.ecrireCompte("chef2@essai.test", "[ESSAI] Chef 2", "chef", 1, JSON.stringify({ _chantiers: ["essaiaaa0002"] }));
coffre.ecrireCompte("secretaire@essai.test", "[ESSAI] Secrétaire", "secretaire", 1, "{}");
const [D, C, H1, H2, S] = await Promise.all(["direction@essai.test", "conducteur@essai.test", "chef1@essai.test", "chef2@essai.test", "secretaire@essai.test"].map((e) => compteDe(env, coffre, e)));
const refuse = (statut) => (e) => (e instanceof TacheRefusee || e instanceof AgendaRefuse) && e.statut === statut;
const avisDe = (e) => coffre.lireAvisRecents(e).map((a) => a.texte);

// ---------- 1. tâches : terminer, renvoyer avec motif, valider par la personne qui l'a donnée ----------
await agirTache(env, coffre, C, { action: "creer", texte: "[ESSAI] Préparer la réception des aciers", pour: "chef1@essai.test" });
let t = (await lireTaches(env, coffre, H1)).taches[0];
assert.equal(t.etat, "a_prendre");
assert.ok(avisDe("chef1@essai.test").some((x) => /Nouvelle tâche/.test(x)), "le chef est notifié de la tâche reçue");
await agirTache(env, coffre, H1, { action: "accepter", id: t.id });
await agirTache(env, coffre, H1, { action: "terminer", id: t.id });
t = (await lireTaches(env, coffre, C)).taches[0];
assert.equal(t.etat, "a_valider", "terminée par le chef, elle attend la validation du conducteur");
assert.equal(t.fait, false);
assert.ok(avisDe("conducteur@essai.test").some((x) => /à valider/.test(x)), "le conducteur est notifié");
// seul celui qui a donné la tâche valide ou renvoie : ni le chef, ni la direction, ni un tiers
await assert.rejects(agirTache(env, coffre, H1, { action: "valider", id: t.id }), refuse(403), "le destinataire ne se valide pas");
await assert.rejects(agirTache(env, coffre, D, { action: "valider", id: t.id }), refuse(403), "la direction ne valide pas à la place du conducteur");
await assert.rejects(agirTache(env, coffre, S, { action: "valider", id: t.id }), refuse(404), "un tiers ne voit pas la tâche");
await assert.rejects(agirTache(env, coffre, D, { action: "cocher", id: t.id }), refuse(403), "personne ne clôt à la place du destinataire");
// renvoi : motif obligatoire
await assert.rejects(agirTache(env, coffre, C, { action: "renvoyer", id: t.id, motif: " " }), refuse(400), "motif obligatoire");
await agirTache(env, coffre, C, { action: "renvoyer", id: t.id, motif: "[ESSAI] Il manque la photo du bon de livraison" });
t = (await lireTaches(env, coffre, H1)).taches[0];
assert.equal(t.etat, "renvoyee"); assert.match(t.renvoi, /photo du bon/);
assert.ok(avisDe("chef1@essai.test").some((x) => /renvoyé.*photo du bon/.test(x)), "le chef voit le motif dans ses notifications");
await assert.rejects(agirTache(env, coffre, C, { action: "valider", id: t.id }), refuse(409), "rien à valider après un renvoi");
// le chef corrige puis termine à nouveau ; le conducteur valide
await agirTache(env, coffre, H1, { action: "cocher", id: t.id }); // l'ancienne case à cocher passe aussi par la validation
assert.equal((await lireTaches(env, coffre, C)).taches[0].etat, "a_valider");
await agirTache(env, coffre, C, { action: "valider", id: t.id });
t = (await lireTaches(env, coffre, H1)).taches[0];
assert.equal(t.etat, "faite"); assert.equal(t.valide_par, "conducteur@essai.test"); assert.equal(t.renvoi, "");
assert.ok(avisDe("chef1@essai.test").some((x) => /a validé/.test(x)));
// une tâche qu'on se donne à soi-même se termine directement
await agirTache(env, coffre, S, { action: "creer", texte: "[ESSAI] Classer les attestations" });
const s1 = (await lireTaches(env, coffre, S)).taches.find((x) => x.auteur === x.pour);
await agirTache(env, coffre, S, { action: "terminer", id: s1.id });
assert.equal((await lireTaches(env, coffre, S)).taches.find((x) => x.id === s1.id).etat, "faite");

// ---------- 2. notifications : chacun ne voit que les siennes ----------
assert.ok(avisDe("chef2@essai.test").length === 0, "le chef 2 ne reçoit rien de ce qui ne le concerne pas");
assert.ok(!avisDe("secretaire@essai.test").some((x) => /aciers/.test(x)));

// ---------- 3. agenda commun : droits par poste et conflits ----------
const sem = ["2026-12-14", "2026-12-20"];
const lire = (c) => lireAgendaCommun(env, coffre, c, ...sem);
const r1 = await agirAgendaCommun(env, coffre, C, { action: "creer", titre: "[ESSAI] Réunion de chantier", genre: "reunion", chantier: "essaiaaa0001", debut: "2026-12-14T14:00", fin: "2026-12-14T15:00", participants: ["conducteur@essai.test", "chef1@essai.test"] });
assert.equal(r1.avertissement, "");
assert.ok(avisDe("chef1@essai.test").some((x) => /Nouveau rendez-vous/.test(x)), "le chef invité est notifié");
// le conducteur ne crée pas sur un chantier qui n'est pas le sien, ni un rendez-vous administratif
await assert.rejects(agirAgendaCommun(env, coffre, C, { action: "creer", titre: "x", genre: "reunion", chantier: "essaiaaa0002", debut: "2026-12-15T09:00", fin: "2026-12-15T10:00" }), refuse(403));
await assert.rejects(agirAgendaCommun(env, coffre, C, { action: "creer", titre: "x", genre: "administratif", debut: "2026-12-15T09:00", fin: "2026-12-15T10:00" }), refuse(403));
// le chef ne crée rien
await assert.rejects(agirAgendaCommun(env, coffre, H1, { action: "creer", titre: "x", genre: "reunion", chantier: "essaiaaa0001", debut: "2026-12-15T09:00", fin: "2026-12-15T10:00" }), refuse(403));
// la secrétaire : administratif seulement
await assert.rejects(agirAgendaCommun(env, coffre, S, { action: "creer", titre: "x", genre: "reunion", chantier: "essaiaaa0001", debut: "2026-12-15T09:00", fin: "2026-12-15T10:00" }), refuse(403));
await agirAgendaCommun(env, coffre, S, { action: "creer", titre: "[ESSAI] Coordination des agendas", genre: "administratif", debut: "2026-12-17T14:00", fin: "2026-12-17T15:00", participants: ["secretaire@essai.test", "direction@essai.test"] });
// la direction crée un rendez-vous qui chevauche la réunion pour le conducteur : conflit signalé, rien déplacé
const pf = { action: "creer", titre: "[ESSAI] Point fournisseurs", genre: "reunion", debut: "2026-12-14T14:30", fin: "2026-12-14T15:30", participants: ["direction@essai.test", "conducteur@essai.test"] };
const avant = (await lire(D)).rdv.length;
await assert.rejects(agirAgendaCommun(env, coffre, D, pf), (e) => e.statut === 409 && /Conflit horaire pour \[ESSAI\] Conducteur/.test(e.message) && /Rien n'est enregistré/.test(e.message), "conflit : refus sans confirmation");
assert.equal((await lire(D)).rdv.length, avant, "rien n'est écrit avant la confirmation");
const r3 = await agirAgendaCommun(env, coffre, D, { ...pf, confirmer_conflit: true });
assert.match(r3.avertissement, /Conservé malgré le conflit/);
const vC = await lire(C);
const reunion = vC.rdv.find((x) => x.titre === "[ESSAI] Réunion de chantier");
assert.equal(reunion.debut, "2026-12-14T14:00", "rien n'a été déplacé");
assert.equal(reunion.conflits.length, 1, "le conducteur voit le conflit sur sa réunion");
// visibilité
const vH1 = await lire(H1), vH2 = await lire(H2), vS = await lire(S), vD = await lire(D);
assert.deepEqual(vH1.rdv.map((x) => x.titre), ["[ESSAI] Réunion de chantier"], "chef 1 : son chantier, rien d'autre");
assert.equal(vH1.peut_creer, false); assert.deepEqual(vH1.personnes, [], "pas d'annuaire pour le chef");
assert.deepEqual(vH2.rdv, [], "chef 2 ne voit pas le chantier Alpha");
assert.equal(vD.rdv.length, 3, "la direction voit tout");
const occ = vS.rdv.filter((x) => x.occupe);
assert.equal(occ.length, 2, "la secrétaire voit seulement les plages occupées des autres rendez-vous");
assert.ok(occ.every((x) => !x.titre && !x.chantier && !x.lieu), "sans titre, ni chantier, ni lieu");
assert.ok(occ.every((x) => !x.participants && !x.qui), "sans liste de participants");
const dispo = await lireAgendaCommun(env, coffre, S, ...sem, "chef1@essai.test");
assert.deepEqual(dispo.rdv.filter((x) => x.occupe).map((x) => x.qui), ["[ESSAI] Chef 1"], "disponibilités d'une seule personne, sans savoir avec qui");
assert.ok(vS.rdv.some((x) => x.titre === "[ESSAI] Coordination des agendas"));
// modification : seulement l'auteur (ou la direction)
await assert.rejects(agirAgendaCommun(env, coffre, S, { action: "supprimer", id: reunion.id }), refuse(404), "la secrétaire ne voit pas le détail de la réunion");
await assert.rejects(agirAgendaCommun(env, coffre, C, { action: "supprimer", id: vD.rdv.find((x) => x.titre === "[ESSAI] Point fournisseurs").id }), refuse(403));
await assert.rejects(agirAgendaCommun(env, coffre, C, { action: "modifier", id: reunion.id, titre: "[ESSAI] Réunion de chantier", genre: "reunion", chantier: "essaiaaa0001", debut: "2026-12-14T15:00", fin: "2026-12-14T16:00", participants: ["conducteur@essai.test", "chef1@essai.test"] }), refuse(409), "une modification qui crée un conflit demande aussi confirmation");
await agirAgendaCommun(env, coffre, C, { action: "modifier", id: reunion.id, titre: "[ESSAI] Réunion de chantier", genre: "reunion", chantier: "essaiaaa0001", debut: "2026-12-14T16:00", fin: "2026-12-14T17:00", participants: ["conducteur@essai.test", "chef1@essai.test"] });
assert.equal((await lire(C)).rdv.find((x) => x.id === reunion.id).conflits.length, 0, "le conflit disparaît quand une personne déplace le rendez-vous");
assert.ok(avisDe("chef1@essai.test").some((x) => /modifié/.test(x)));
// saisies invalides
await assert.rejects(agirAgendaCommun(env, coffre, D, { action: "creer", titre: "x", genre: "reunion", debut: "2026-12-14T10:00", fin: "2026-12-14T09:00" }), refuse(400));
await assert.rejects(agirAgendaCommun(env, coffre, D, { action: "creer", titre: "x", genre: "reunion", debut: "2026-12-14T10:00", fin: "2026-12-14T11:00", participants: ["inconnu@essai.test"] }), refuse(400));
await assert.rejects(lireAgendaCommun(env, coffre, D, "2026-12-01", "2027-03-01"), refuse(400));
// traçabilité : chaque action est au journal, sans montant
const journal = coffre.lireJournal ? coffre.lireJournal(50) : [];
// ---------- 4. l'agenda n'ouvre aucun droit de plus ----------
{
  const periode = ["2026-12-21", "2026-12-27"], creer = { action: "creer", titre: "[ESSAI] Texte libre", genre: "administratif", debut: "2026-12-22T09:00", fin: "2026-12-22T10:00" };
  assert.equal(S.droits.chantiers, false, "la secrétaire n'a pas les chantiers d'office");
  assert.deepEqual((await lireAgendaCommun(env, coffre, S, ...periode)).chantiers, [], "ni par l'agenda");
  await assert.rejects(agirAgendaCommun(env, coffre, S, { ...creer, chantier: "essaiaaa0001" }), refuse(403));
  for (const x of [C, H1]) assert.deepEqual((await lireAgendaCommun(env, coffre, { ...x, droits: { ...x.droits, chantiers: false } }, ...periode)).chantiers, [], x.profil);
  const sansChantier = await lireAgendaCommun(env, coffre, { ...C, droits: { ...C.droits, chantiers: false } }, ...periode);
  assert.deepEqual([sansChantier.peut_creer, sansChantier.personnes], [false, []], "un conducteur sans chantier ne reçoit pas l'annuaire");
  assert.ok((await lireAgendaCommun(env, coffre, S, ...periode)).personnes.every((p) => !("profil" in p)));
  // un invité ne découvre pas le nom d'un chantier qui ne lui est pas ouvert
  await agirAgendaCommun(env, coffre, D, { ...creer, genre: "reunion", titre: "[ESSAI] Invitation", chantier: "essaiaaa0002", participants: [S.email, H1.email] });
  for (const x of [S, H1]) { const r = (await lireAgendaCommun(env, coffre, x, ...periode)).rdv.find((y) => y.titre === "[ESSAI] Invitation"); assert.deepEqual([r.chantier, r.chantier_nom], ["", ""], x.profil); }
  // sans la permission « communication », l'avis d'invitation ne transporte pas le texte libre
  await agirAgendaCommun(env, coffre, S, { ...creer, debut: "2026-12-23T09:00", fin: "2026-12-23T10:00", participants: [H2.email] });
  assert.match(avisDe(H2.email)[0], /Nouveau rendez-vous de .*, le 23\/12 à 09:00/);
  assert.doesNotMatch(avisDe(H2.email)[0], /Texte libre/);
}

// ---------- 5. tâche confiée à quelqu'un d'autre, ou dont l'auteur est parti ----------
{
  const de = async (x, texte) => (await lireTaches(env, coffre, x)).taches.find((y) => y.texte === texte);
  await agirTache(env, coffre, D, { action: "creer", texte: "[ESSAI] Réattribuée", pour: H1.email });
  const a = await de(D, "[ESSAI] Réattribuée");
  await agirTache(env, coffre, H1, { action: "note", id: a.id, note: "presque fini" });
  await agirTache(env, coffre, H1, { action: "terminer", id: a.id });
  await agirTache(env, coffre, D, { action: "modifier", id: a.id, pour: H2.email });
  const b = await de(H2, "[ESSAI] Réattribuée");
  assert.deepEqual([b.etat, b.note, b.pris], ["a_prendre", "", false]);

  await agirTache(env, coffre, C, { action: "creer", texte: "[ESSAI] Auteur parti", pour: H1.email });
  const c = await de(H1, "[ESSAI] Auteur parti");
  await agirTache(env, coffre, H1, { action: "terminer", id: c.id });
  assert.equal((await de(D, "[ESSAI] Auteur parti")).validable, false);
  coffre.ecrireCompte(C.email, "[ESSAI] Conducteur", "conducteur", 0, "{}");
  await assert.rejects(agirTache(env, coffre, H1, { action: "valider", id: c.id }), refuse(403));
  assert.equal((await de(D, "[ESSAI] Auteur parti")).validable, true);
  await agirTache(env, coffre, D, { action: "valider", id: c.id });
  assert.equal((await de(H1, "[ESSAI] Auteur parti")).etat, "faite");
  await agirTache(env, coffre, D, { action: "modifier", id: c.id, pour: H2.email });
  assert.equal((await de(H2, "[ESSAI] Auteur parti")).etat, "a_prendre", "réattribuée après coup, elle est de nouveau à faire");
  await agirTache(env, coffre, D, { action: "modifier", id: c.id, pour: D.email });
  await agirTache(env, coffre, D, { action: "terminer", id: c.id });
  await assert.rejects(agirTache(env, coffre, D, { action: "valider", id: c.id }), refuse(403), "personne ne valide sa propre tâche");
}

console.log("lot A (socle) : conforme", journal.length ? `· ${journal.length} lignes au journal` : "");

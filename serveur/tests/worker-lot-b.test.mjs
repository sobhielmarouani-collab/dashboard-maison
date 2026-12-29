import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker, { Coffre } from "../src/index.js";
import { baseMemoire } from "./base-memoire.mjs";

const origine = "http://127.0.0.1:61000";
const env = { MODE_TEST: "1", BASE_ESSAI: "recette-lot-b", ORIGINES_AUTORISEES: origine, ADRESSES_AUTORISEES: "direction@example.com" };
const m = baseMemoire();
m.ctx.storage.transactionSync = fn => {
  m.sql.exec("BEGIN");
  try { const r = fn(); m.sql.exec("COMMIT"); return r; }
  catch (e) { m.sql.exec("ROLLBACK"); throw e; }
};
let coffre = new Coffre(m.ctx, env);
env.COFFRE = {
  idFromName: nom => { assert.equal(nom, "recette-lot-b"); return nom; },
  get: () => coffre,
};
const alpha = "essaiaaa0001";
const beta = "essaiaaa0002";
coffre.ecrirePartage("chantiers", JSON.stringify([
  { id: alpha, nom: "[ESSAI] Alpha" }, { id: beta, nom: "[ESSAI] Bêta" },
]), "direction@example.com");
const roles = {
  direction: ["direction",{}],
  chef: ["chef",{_chantiers:[alpha,beta]}], autre: ["chef",{_chantiers:[beta]}],
  conducteur: ["conducteur",{_tous_chantiers:false,_chantiers_an:[alpha]}],
  sansChantier: ["conducteur",{_tous_chantiers:false,_chantiers_an:[]}],
  aConfirmer: ["conducteur",{}], sansDroit: ["conducteur",{_tous_chantiers:false,_chantiers_an:[alpha],chantiers:false}],
  sec: ["secretaire",{}], secRefuse: ["secretaire",{personnel_admin:false}],
};
const jetons = {};
for (const [k,[profil,droits]] of Object.entries(roles)) {
  const email = k.toLowerCase()+"@example.com";
  coffre.ecrireCompte(email, email, profil, 1, JSON.stringify(droits));
  const jeton = crypto.randomUUID();
  jetons[k] = jeton;
  const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(jeton));
  coffre.creerSession(Buffer.from(digest).toString("hex"),email,Date.now()+60_000);
}
async function appel(role, chemin, body, statut=200, environnement=env, execution=worker) {
  const req = new Request(origine+chemin, {
    method: body ? "POST" : "GET",
    headers: { Origin: origine, ...(role ? { Authorization: "Bearer "+jetons[role] } : {}) },
    body: body && JSON.stringify(body),
  });
  const result = await execution.fetch(req, environnement);
  const json = await result.json();
  assert.equal(result.status,statut, JSON.stringify(json).slice(0,200));
  return json;
}
const rp="/rapports-lot-b", pt="/pointages-lot-b", sg="/signalements-lot-b";
assert.equal((await appel(null,"/config")).lot_b,true);
const avecSecretsFictifs = { ...env, ANTHROPIC_API_KEY: "cle-fictive", GOOGLE_TTS_CLE: "cle-fictive" };
const fetchInitial = globalThis.fetch;
let appelsExternes = 0;
globalThis.fetch = () => { appelsExternes++; throw Error("Aucun appel réseau attendu."); };
try {
  const avant = m.ecritures();
  await worker.scheduled({}, avecSecretsFictifs, { waitUntil: () => { throw Error("Programme déclenché."); } });
  await appel("chef", "/assistant", { phrase: "Briefing fictif" }, 503, avecSecretsFictifs);
  await appel("chef", "/briefing", undefined, 503, avecSecretsFictifs);
  await appel("chef", "/briefing", { action: "refaire" }, 503, avecSecretsFictifs);
  await appel("chef", "/voix", { texte: "Essai" }, 503, avecSecretsFictifs);
  await appel("sec", "/analytique", { action: "importer", fichier: "essai.pdf" }, 503, avecSecretsFictifs);
  assert.equal((await appel("direction", "/conso", undefined, 200, avecSecretsFictifs)).reglages_programme.actif, false);
  await appel("direction", "/conso", { programme: { actif: true } }, 409, avecSecretsFictifs);
  assert.equal(m.ecritures(), avant);
  assert.equal(appelsExternes, 0);
  console.log("Programme, assistant, briefing, voix et import IA bloqués même avec des clés fictives : aucune sortie et aucune écriture.");
} finally { globalThis.fetch = fetchInitial; }
await appel(null,rp,undefined,401);
await appel("chef",rp,undefined,404,{...env,MODE_TEST:"0"});
await appel("chef",rp,undefined,404,{...env,BASE_ESSAI:"recette-a4"});
await appel("chef",rp,undefined,503,{...env,BASE_ESSAI:undefined});
assert.equal((await appel("chef",pt)).chantiers.length,2);
assert.equal((await appel("sansChantier",rp)).chantiers.length,0);
assert.equal((await appel("aConfirmer",rp)).chantiers.length,0,"fiche d’avant, non revue : aucun chantier ouvert");
await appel("secRefuse",pt,undefined,403);
const date="2026-12-09";
const base={chantier:alpha,date};
const photoOriginale=readFileSync(new URL("../../photo-chantier-fictive.png",import.meta.url));
const finExif=45+photoOriginale.readUInt32BE(33);
const image=octets=>"data:image/png;base64,"+octets.toString("base64");
const photo=image(Buffer.concat([photoOriginale.subarray(0,33),photoOriginale.subarray(finExif)]));
await appel("chef",rp,{...base,action:"enregistrer",photos:[image(photoOriginale)]},400);
const rapport={...base,travaux:"Essai coffrage",photos:[photo]};
const {id}=await appel("chef",rp,{...rapport,action:"enregistrer"});
assert.equal((await appel("conducteur",rp)).rapports.length,0);
assert.equal((await appel("autre",rp)).rapports.length,0);
await appel("chef",rp,{id,...rapport,action:"transmettre"});
assert.equal((await appel("conducteur",rp)).avis.length,1);
assert.equal((await appel("sansChantier",rp)).avis.length,0);
await appel("conducteur",rp,{id,action:"renvoyer",version:1,motif:" "},400);
await appel("conducteur",rp,{id,action:"renvoyer",version:1,motif:"Préciser le secteur"});
await appel("chef",rp,{id,...rapport,travaux:"Coffrage zone nord",action:"transmettre"});
await appel("conducteur",rp,{id,action:"valider",version:1},409);
await appel("conducteur",rp,{id,action:"valider",version:2});
await appel("chef",pt,{...base,action:"brouillon",version:0,lignes:[480,450,0]});
assert.equal((await appel("sec",pt)).feuilles.length,0);
await appel("chef",pt,{...base,action:"transmettre",version:1,lignes:[480,450,0]});
// pointage : le Conducteur du chantier contrôle ou renvoie, la Secrétaire ne vérifie qu'ensuite
const etatPointage=async role=>(await appel(role,pt)).feuilles.map(f=>[f.etat,f.lignes.reduce((a,n)=>a+n,0)]);
const troptot=async version=>assert.match((await appel("sec",pt,{...base,action:"verifier",version},409)).message,/contrôle du Conducteur est requis/);
await troptot(2);
for(const role of ["sansChantier","aConfirmer"]){
  assert.deepEqual(await etatPointage(role),[]);
  await appel(role,pt,{...base,action:"controler",version:2},403);
}
for(const role of ["sansDroit","direction"]) await appel(role,pt,undefined,403);
for(const role of ["sec","chef"]) for(const action of ["controler","renvoyer"]) await appel(role,pt,{...base,action,motif:"Essai",version:2},403);
await appel("conducteur",pt,{...base,action:"verifier",version:2},403);
await appel("conducteur",pt,{...base,action:"transmettre",version:2,lignes:[0,0,0]},403);
await appel("conducteur",pt,{...base,action:"renvoyer",motif:" ",version:2},400);
await appel("conducteur",pt,{...base,action:"renvoyer",motif:"Corriger les heures de Hugo",version:1},409);
await appel("conducteur",pt,{...base,action:"renvoyer",motif:"Corriger les heures de Hugo",version:2});
assert.match((await appel("chef","/taches")).avis[0].texte,/^Pointage du 09\/12\/2026, \[ESSAI\] Alpha, à corriger : Corriger les heures de Hugo$/);
await troptot(3);
await appel("conducteur",pt,{...base,action:"controler",version:3},409);
await appel("chef",pt,{...base,action:"transmettre",version:3,lignes:[480,420,0]});
await troptot(4);
await appel("conducteur",pt,{...base,action:"controler",version:4});
await appel("conducteur",pt,{...base,action:"renvoyer",motif:"Trop tard",version:5},409);
assert.deepEqual(await etatPointage("conducteur"),[["controle",900]]);
await appel("sec",pt,{...base,action:"verifier",version:5});
assert.deepEqual(await etatPointage("chef"),[["verifie",900]]);
{
  const vu=await appel("chef",pt), f=vu.feuilles[0];
  assert.deepEqual([f.nomControle,f.nomVerification,f.historique.map(h=>h.nomPar)],["conducteur@example.com","sec@example.com",["conducteur@example.com","chef@example.com"]]);
  for(const cle of ["auteur","controlePar","verificationPar"]) assert.ok(!(cle in f),cle);
  assert.ok(!f.historique.some(h=>"par" in h||"de" in h));
}
// chantier sans Conducteur, puis Chef parti : la Direction et les autres Chefs sont prévenus, la feuille renvoyée se reprend
{
  const jour={chantier:beta,date}, avis=async role=>(await appel(role,"/taches")).avis.map(a=>a.texte);
  assert.equal((await appel("chef",pt,{...jour,action:"transmettre",version:0,lignes:[480]})).personne,true);
  assert.ok((await avis("direction")).some(t=>/Bêta : à contrôler, mais aucun Conducteur/.test(t)));
  assert.equal((await appel("sec",pt)).feuilles.find(f=>f.chantier===beta).manque,"conducteur");
  const fiche=(role,actif,droits)=>coffre.ecrireCompte(role+"@example.com",role+"@example.com",roles[role][0],actif,JSON.stringify(droits));
  fiche("conducteur",1,{_tous_chantiers:false,_chantiers_an:[alpha,beta]});
  await appel("autre",pt,{...jour,action:"transmettre",version:1,lignes:[420]},409);
  fiche("chef",1,{_chantiers:[alpha]});
  const long="Heures à revoir ".repeat(30).trim();
  assert.ok(!("personne" in await appel("conducteur",pt,{...jour,action:"renvoyer",motif:long,version:1})));
  const recu=(await avis("autre"))[0];
  assert.ok(recu.length===300&&recu.endsWith("…"),recu);
  assert.ok(!(await avis("chef")).some(a=>/Bêta/.test(a)));
  await appel("chef",pt,{...jour,action:"transmettre",version:2,lignes:[420]},403);
  await appel("autre",pt,{...jour,action:"brouillon",version:2,lignes:[420]});
  await appel("autre",pt,{...jour,action:"transmettre",version:3,lignes:[420]});
  const f=(await appel("conducteur",pt)).feuilles.find(f=>f.chantier===beta);
  assert.deepEqual([f.nomAuteur,f.historique.map(h=>[h.action,h.nomPar,h.nomDe])],["autre@example.com",[["renvoi","conducteur@example.com",undefined],
    ["reprise","autre@example.com","chef@example.com"],["retransmission","autre@example.com",undefined]]]);
  coffre.ecrireCompte("autre@example.com","autre@example.com","chef",1,JSON.stringify({_chantiers:[]}));
  assert.equal((await appel("conducteur",pt,{...jour,action:"renvoyer",motif:"Essai",version:4})).personne,true);
  assert.ok((await avis("direction")).some(t=>/aucun Chef n'est affecté/.test(t)));
  for(const role of ["chef","autre","conducteur"]) fiche(role,1,roles[role][1]);
  await appel("chef",pt,{...jour,action:"transmettre",version:5,lignes:[450]});
}
// brouillon : à son auteur tant qu'il est affecté au chantier, repris ensuite avec sa trace ; compte désactivé compris
{
  const saisie=(role,jour,action,version,minutes,statut)=>appel(role,pt,{chantier:beta,date:jour,action,version,lignes:[minutes]},statut);
  const fiche=(actif,droits)=>coffre.ecrireCompte("chef@example.com","chef@example.com","chef",actif,JSON.stringify(droits));
  await saisie("chef","2026-12-10","brouillon",0,480);
  await saisie("chef","2026-12-11","brouillon",0,480);
  await saisie("chef","2026-12-12","transmettre",0,480);
  await saisie("autre","2026-12-10","brouillon",1,420,409);
  const vue=async()=>{ const f=(await appel("autre",pt)).feuilles.find(f=>f.date==="2026-12-10"); return [f.autreChef,f.bloquee,f.nomAuteur]; };
  assert.deepEqual(await vue(),[true,true,"chef@example.com"]);
  assert.ok(!(await appel("chef",pt)).feuilles.some(f=>"autreChef" in f&&f.date==="2026-12-10"));
  fiche(1,{_chantiers:[alpha]});
  assert.deepEqual(await vue(),[true,undefined,"chef@example.com"]);
  await saisie("autre","2026-12-10","brouillon",0,420,409);
  await saisie("autre","2026-12-10","brouillon",1,420);
  await saisie("autre","2026-12-12","transmettre",1,420,409);
  fiche(0,{_chantiers:[alpha,beta]});
  await saisie("autre","2026-12-11","transmettre",1,450);
  fiche(1,{_chantiers:[alpha,beta]});
  // la désactivation a fermé sa session
  coffre.creerSession(Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(jetons.chef))).toString("hex"),"chef@example.com",Date.now()+60_000);
  await saisie("chef","2026-12-10","brouillon",2,480,409);
  const feuilles=(await appel("autre",pt)).feuilles.filter(f=>["2026-12-10","2026-12-11"].includes(f.date));
  assert.deepEqual(feuilles.map(f=>[f.etat,f.lignes[0],f.nomAuteur,f.historique.map(h=>[h.action,h.nomPar,h.nomDe])]),[
    ["brouillon",420,"autre@example.com",[["reprise","autre@example.com","chef@example.com"]]],["transmis",450,"autre@example.com",[["reprise","autre@example.com","chef@example.com"]]]]);
}
// brouillon supprimé : par son auteur, jamais transmis ; ses heures quittent la base, et un écran resté sur l'ancien n'écrase pas le nouveau
{
  const jour="2026-12-22", pose=(role,action,version,minutes,statut,site=beta)=>appel(role,pt,{chantier:site,date:jour,action,version,...(minutes!==undefined&&{lignes:[minutes]})},statut);
  const vues=async role=>(await appel(role,pt)).feuilles.filter(f=>f.date===jour).map(f=>[f.etat,f.version,f.lignes[0]]);
  const enBase=()=>m.sql.exec("SELECT contenu FROM lot_b_documents WHERE module='pointages' AND identifiant=?",beta+"/"+jour).toArray()[0].contenu;
  const conducteurSur=droits=>coffre.sql.exec("UPDATE comptes SET droits=? WHERE email='conducteur@example.com'",JSON.stringify(droits)); // sans avis de départ
  conducteurSur({_tous_chantiers:false,_chantiers_an:[alpha,beta]});
  await pose("chef","supprimer",0,undefined,409);
  await pose("chef","brouillon",0,477);
  assert.match((await pose("autre","supprimer",1,undefined,403)).message,/Seul le Chef/);
  await pose("conducteur","supprimer",1,undefined,403);
  await pose("sec","supprimer",1,undefined,403);
  await pose("chef","brouillon",1,478);
  await pose("chef","supprimer",1,undefined,409);
  assert.deepEqual(await vues("chef"),[["brouillon",2,478]]);
  const rendu=await pose("chef","supprimer",2);
  assert.ok(!("auteur" in rendu));
  await pose("chef","supprimer",2); // réponse perdue, geste refait
  // cette réponse passe avant le contrôle du chantier : elle n'est due qu'à l'auteur
  const avantRefus=enBase();
  assert.match((await pose("autre","supprimer",2,undefined,409)).message,/n'existe plus/);
  const droitsAutre=coffre.lireCompte("autre@example.com").droits, fixerAutre=d=>coffre.sql.exec("UPDATE comptes SET droits=? WHERE email='autre@example.com'",d);
  fixerAutre(JSON.stringify({_chantiers:[]}));
  assert.deepEqual(await pose("autre","supprimer",2,undefined,403),{message:"Chantier non autorisé."});
  fixerAutre(droitsAutre);
  for(const role of ["conducteur","sec"]) await pose(role,"supprimer",2,undefined,403);
  assert.equal(enBase(),avantRefus);
  for(const role of ["chef","autre","conducteur","sec"]) assert.deepEqual(await vues(role),[]);
  const trace=JSON.parse(enBase());
  assert.deepEqual(Object.keys(trace).sort(),["auteur","chantier","date","equipe","etat","lignes","supprimeLe","version"]);
  assert.deepEqual([trace.equipe,trace.lignes],[[],[]]); // lisible par la version d'avant
  await pose("conducteur","controler",3,undefined,409);
  await pose("chef","brouillon",2,479,409);
  await pose("chef","brouillon",0,480);
  assert.deepEqual(await vues("chef"),[["brouillon",4,480]]);
  await pose("chef","brouillon",1,479,409);
  await pose("chef","transmettre",4,480);
  await pose("chef","supprimer",5,undefined,409);
  await appel("conducteur",pt,{chantier:beta,date:jour,action:"renvoyer",version:5,motif:"Essai"});
  await pose("chef","supprimer",6,undefined,409);
  assert.deepEqual(await vues("chef"),[["renvoye",6,480]]);
  // repris à un Chef parti (bloc précédent), il porte les heures de celui-ci
  await appel("autre",pt,{chantier:beta,date:"2026-12-10",action:"supprimer",version:2},409);
  // chantier retiré de la liste : il part avec son dernier brouillon, et le geste refait est accepté
  const retire="essaiaaa0009", liste=coffre.lirePartage("chantiers").valeur, droits=coffre.lireCompte("chef@example.com").droits;
  const fixer=d=>coffre.sql.exec("UPDATE comptes SET droits=? WHERE email='chef@example.com'",d);
  const vus=async()=>(await appel("chef",pt)).chantiers.some(c=>c.id===retire);
  coffre.ecrirePartage("chantiers",JSON.stringify([...JSON.parse(liste),{id:retire,nom:"[ESSAI] Retiré",statut:"encours"}]),"direction@example.com");
  fixer(JSON.stringify({_chantiers:[alpha,beta,retire]}));
  await appel("chef",pt,{chantier:retire,date:jour,action:"brouillon",version:0,equipe:["Ana Essai"],lignes:[480]});
  coffre.ecrirePartage("chantiers",liste,"direction@example.com");
  assert.equal(await vus(),true);
  for(let i=0;i<2;i++) await appel("chef",pt,{chantier:retire,date:jour,action:"supprimer",version:1});
  assert.equal(await vus(),false);
  fixer(droits);
  conducteurSur(roles.conducteur[1]);
}
// départ après l'envoi : la Direction (propriétaire sans fiche et comptes actifs) l'apprend une fois, jamais un compte désactivé
{
  const jour="2026-12-13", recus=email=>coffre.lireAvis(email).filter(a=>/plus aucun/.test(a.texte)).map(a=>a.texte);
  const poser=(role,actif,droits)=>coffre.ecrireCompte(role+"@example.com",role+"@example.com",roles[role][0],actif,JSON.stringify(droits));
  coffre.sql.exec("DELETE FROM comptes WHERE email='direction@example.com'"); // propriétaire : reconnu par le réglage, sans fiche
  coffre.ecrireCompte("adjoint@example.com","Adjoint","direction",1,"{}");
  coffre.ecrireCompte("ancien@example.com","Ancien","direction",0,"{}");
  coffre.ecrireCompte("chefparti@example.com","Parti","chef",0,JSON.stringify({_chantiers:[alpha]}));
  await appel("chef",pt,{chantier:alpha,date:jour,action:"transmettre",version:0,lignes:[480,450,0]});
  assert.deepEqual(recus("adjoint@example.com"),[]);
  assert.equal(poser("conducteur",0,roles.conducteur[1]),true);
  poser("conducteur",0,roles.conducteur[1]);
  for(const email of ["direction@example.com","adjoint@example.com"]) assert.deepEqual(recus(email),["[ESSAI] Alpha : 1 pointage à contrôler, mais plus aucun Conducteur n'est affecté à ce chantier."]);
  assert.deepEqual(recus("ancien@example.com"),[]);
  poser("conducteur",1,roles.conducteur[1]);
  coffre.creerSession(Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(jetons.conducteur))).toString("hex"),"conducteur@example.com",Date.now()+60_000);
  await appel("conducteur",pt,{chantier:alpha,date:jour,action:"renvoyer",motif:"Essai",version:1});
  assert.deepEqual(coffre.lireAvis("chefparti@example.com"),[]);
  coffre.desactiverCompte("chef@example.com",1,true);
  assert.match(recus("adjoint@example.com")[0],/Alpha : 1 pointage à corriger, mais plus aucun Chef/);
  assert.equal((await appel("sec",pt)).feuilles.find(f=>f.date===jour).manque,"chef");
  const creer=coffre.creerAvis; coffre.creerAvis=()=>{ throw Error("avis en panne"); };
  poser("chef",1,roles.chef[1]);
  coffre.desactiverCompte("chef@example.com",1,true);
  assert.equal(coffre.lireCompte("chef@example.com").actif,0,"un avis en panne n'empêche pas de couper un accès");
  // l'avis manqué part à la demande suivante, une seule fois ; toujours en panne, il ne bloque pas les pointages et reste dû
  const corriger=()=>recus("adjoint@example.com").filter(t=>/à corriger/.test(t)).length, dus=corriger();
  await appel("sec",pt);
  assert.equal(corriger(),dus);
  const retablir=()=>coffre.ecrireCompte("sansdroit@example.com","sansdroit@example.com","conducteur",1,JSON.stringify(roles.sansDroit[1]));
  coffre.creerAvis=(email,texte)=>{ if(email==="adjoint@example.com") throw Error("panne au deuxième avis"); creer.call(coffre,email,texte); };
  const complets=recus("direction@example.com").length;
  retablir();
  assert.equal(recus("direction@example.com").length,complets,"tous les avis partent, ou aucun");
  coffre.creerAvis=creer;
  await appel("sec",pt); await appel("sec",pt); poser("chef",0,roles.chef[1]);
  assert.equal(corriger(),dus+1);
  // liste des chantiers illisible au moment du départ : l'avis part une fois la liste revenue
  poser("chef",1,roles.chef[1]);
  const lirePartage=coffre.lirePartage; coffre.lirePartage=()=>({valeur:"{"});
  coffre.desactiverCompte("chef@example.com",1,true);
  coffre.lirePartage=lirePartage;
  await appel("sec",pt);
  assert.equal(corriger(),dus+2);
  // un brouillon laissé sans Chef est signalé aussi
  poser("chef",1,roles.chef[1]);
  coffre.creerSession(Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(jetons.chef))).toString("hex"),"chef@example.com",Date.now()+60_000);
  await appel("chef",pt,{chantier:alpha,date:"2026-12-14",action:"brouillon",version:0,lignes:[480,450,0]});
  coffre.desactiverCompte("chef@example.com",1,true);
  assert.ok(recus("adjoint@example.com").includes("[ESSAI] Alpha : 1 pointage à terminer, mais plus aucun Chef n'est affecté à ce chantier."));
  // brouillon déjà sans Chef avant que ces avis existent : annoncé à la première lecture, une fois
  const terminer=()=>recus("adjoint@example.com").filter(t=>/à terminer/.test(t)).length, annonces=terminer(), autres=recus("adjoint@example.com").length;
  coffre.sql.exec("DELETE FROM lot_b_documents WHERE module='avis-pointages'");
  await appel("sec",pt); await appel("sec",pt);
  assert.deepEqual([terminer(),recus("adjoint@example.com").length],[annonces+1,autres+1]);
  // la note d'un avis dû survit à une panne de sa réécriture
  poser("chef",1,roles.chef[1]);
  coffre.creerAvis=()=>{ throw Error("avis en panne"); };
  coffre.desactiverCompte("chef@example.com",1,true);
  coffre.sql.exec("CREATE TRIGGER note BEFORE INSERT ON lot_b_documents WHEN NEW.module='avis-pointages' BEGIN SELECT RAISE(ABORT,'note en panne'); END");
  await appel("sec",pt);
  coffre.sql.exec("DROP TRIGGER note");
  coffre.creerAvis=creer;
  await appel("sec",pt);
  assert.equal(terminer(),annonces+2);
  // une fiche de compte abîmée ne prive que son titulaire
  coffre.sql.exec("UPDATE comptes SET droits='{abîmé' WHERE email='sansdroit@example.com'");
  for(const role of ["sec","conducteur","autre"]) await appel(role,pt);
  retablir();
  poser("chef",1,roles.chef[1]); coffre.ecrireCompte("direction@example.com","direction@example.com","direction",1,"{}");
  coffre.creerSession(Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(jetons.chef))).toString("hex"),"chef@example.com",Date.now()+60_000);
}
// le Conducteur aussi choisit sa période : seules les feuilles vérifiées sont filtrées
assert.equal((await appel("conducteur",pt+"?du=2020-01-01&au=2020-01-31")).feuilles.filter(f=>f.etat==="verifie").length,0);
assert.equal((await appel("conducteur",pt+"?du=2026-12-09&au=2026-12-09")).feuilles.filter(f=>f.etat==="verifie").length,1);
const {id:signal}=await appel("chef",sg,{chantier:alpha,action:"signaler",type:"panne",priorite:"urgente",titre:"Pompe fictive",description:"Arrêt constaté"},201);
assert.equal((await appel("autre",sg)).signalements.length,0);
const renvoi={chantier:alpha,action:"signaler",type:"anomalie",priorite:"normale",titre:"Envoi répété",description:"Réponse perdue",envoi:crypto.randomUUID()};
const premierEnvoi=await appel("chef",sg,renvoi,201);
assert.equal((await appel("chef",sg,renvoi)).id,premierEnvoi.id,"un nouvel essai ne crée pas de doublon");
assert.equal((await appel("chef",sg)).signalements.length,2);
await appel("chef",sg,{...renvoi,description:"Réponse perdue, texte corrigé"},201);
assert.deepEqual((await appel("chef",sg)).signalements.map(s=>s.description).filter(d=>d.startsWith("Réponse")).sort(),["Réponse perdue","Réponse perdue, texte corrigé"],"une correction n'est jamais avalée");
await appel("conducteur",sg,{id:signal,action:"prendre",version:1});
await appel("conducteur",sg,{id:signal,action:"resoudre",version:2,note:"Pompe remplacée"});

// lot C : le Chef propose sur un lot, le Conducteur renvoie ou valide ; le relevé du chantier est celui du tableau de bord
const av="/avancement-lot-c", lotA={chantier:alpha,lot:"gros-oeuvre"};
const suiviAlpha=async role=>(await appel(role,av)).chantiers.find(c=>c.id===alpha);
const lotAlpha=async role=>(await suiviAlpha(role)).lots.find(l=>l.id==="gros-oeuvre");
const sansTrace=async(...a)=>{ const avant=m.ecritures(); await appel(...a); assert.equal(m.ecritures(),avant,"refus sans écriture"); };
await appel("chef",av,undefined,404,{...env,BASE_ESSAI:"recette-a4"});
for(const role of ["direction","sec","sansDroit"]) await sansTrace(role,av,undefined,403);
assert.deepEqual((await appel("conducteur",av)).chantiers.map(c=>c.id),[alpha]);
assert.deepEqual((await appel("autre",av)).chantiers.map(c=>c.id),[beta]);
for(const role of ["sansChantier","aConfirmer"]) assert.deepEqual((await appel(role,av)).chantiers,[]);
const proposer={...lotA,action:"proposer",version:0,avancement:50,note:"Zone nord"};
for(const [role,corps,statut] of [
  ["autre",proposer,403],["aConfirmer",{...proposer,action:"relever"},403],["conducteur",proposer,403],["conducteur",{...proposer,chantier:beta,action:"relever"},403],
  ["chef",{...proposer,lot:undefined},403],["chef",{...proposer,lot:"terrassement"},404],["chef",{...proposer,lot:null},404],["chef",{...proposer,action:"relever"},403],["chef",{...proposer,action:"valider"},403],
  ["chef",{...proposer,action:"constructor"},400],["chef",{...proposer,version:undefined},409],["chef",{...proposer,note:" "},400],["chef",{...proposer,note:"x".repeat(501)},400],
  ...[-1,101,1.5,"50",null].map(avancement=>["chef",{...proposer,avancement},400]),["conducteur",{...lotA,action:"valider",version:0},409],
]) await sansTrace(role,av,corps,statut);
await appel("chef",av,proposer);
await sansTrace("chef",av,proposer,200); // réponse perdue, même envoi répété
for(const autre of [{note:"Autre texte"},{avancement:51}]) await sansTrace("chef",av,{...proposer,...autre},409);
await sansTrace("chef",av,{...proposer,version:1,note:"Autre texte"},409);
await sansTrace("conducteur",av,{...lotA,action:"relever",version:1,avancement:10,note:"x"},409);
assert.ok(!JSON.stringify([await suiviAlpha("chef"),await suiviAlpha("conducteur")]).includes("@"),"aucune adresse envoyée aux pages");
assert.equal((await lotAlpha("conducteur")).avancement,0,"une proposition ne change pas l'avancement");
await sansTrace("conducteur",av,{...lotA,action:"renvoyer",version:1,motif:" "},400);
await sansTrace("conducteur",av,{...lotA,action:"renvoyer",version:1,motif:"x".repeat(501)},400);
const renvoyer={...lotA,action:"renvoyer",version:1,motif:"Retirer la piste provisoire"};
await appel("conducteur",av,renvoyer); await sansTrace("conducteur",av,renvoyer,200); await sansTrace("conducteur",av,{...renvoyer,motif:"Autre motif"},409);
assert.equal((await lotAlpha("chef")).proposition.renvoi.motif,renvoyer.motif);
await sansTrace("conducteur",av,{...lotA,action:"valider",version:2},409);
await appel("chef",av,{...proposer,version:2,avancement:45});
const valider={...lotA,action:"valider",version:3};
await appel("conducteur",av,valider); await sansTrace("conducteur",av,valider,200);
await sansTrace("conducteur",av,{...valider,version:4},409);
const enBase=()=>JSON.parse(coffre.lirePartage("chantiers").valeur);
const autresAvant=JSON.stringify(enBase().find(c=>c.id===beta));
assert.equal(enBase().find(c=>c.id===alpha).avancement??0,0,"valider un lot ne change pas le chantier entier");
const relever={chantier:alpha,action:"relever",version:0,avant:0,avancement:30,note:"Visite"};
await appel("conducteur",av,relever); await sansTrace("conducteur",av,relever,200); await sansTrace("conducteur",av,{...relever,avancement:31},409);
assert.equal(enBase().find(c=>c.id===alpha).avancement,30,"le tableau de bord montre le même chiffre");
assert.equal(JSON.stringify(enBase().find(c=>c.id===beta)),autresAvant,"les autres chantiers ne bougent pas");
coffre.ecrirePartage("chantiers",JSON.stringify(enBase().map(c=>c.id===alpha?{...c,avancement:40}:c)),"direction@example.com");
await sansTrace("conducteur",av,{...relever,version:1,avant:30,avancement:50},409); // l'écran montrait encore 30 %
assert.equal((await appel("conducteur",av,{...relever,version:1,avant:40,avancement:50})).historique.at(-1).avant,40,"un changement fait au tableau de bord est repris");

m.sql.exec("CREATE TRIGGER panne BEFORE INSERT ON lot_b_documents BEGIN SELECT RAISE(ABORT, 'panne d''essai'); END");
const avantPanne=JSON.stringify([enBase(),await suiviAlpha("conducteur")]);
await assert.rejects(appel("conducteur",av,{...relever,version:2,avant:50,avancement:70}));
m.sql.exec("DROP TRIGGER panne");
assert.equal(JSON.stringify([enBase(),await suiviAlpha("conducteur")]),avantPanne,"panne pendant l'écriture : ni la liste ni le suivi ne changent");
// un relevé du Conducteur débloque un lot dont la proposition a été renvoyée ; tous les renvois restent
await appel("chef",av,{...proposer,version:4,avancement:60}); await appel("conducteur",av,{...renvoyer,version:5,motif:"Second motif"});
await appel("conducteur",av,{...lotA,action:"relever",version:6,avancement:48,note:"Relevé en son absence"});

coffre = new Coffre(m.ctx, env);
const lotRelu=await lotAlpha("chef");
assert.deepEqual([lotRelu.avancement,lotRelu.version,lotRelu.renvois.length,lotRelu.proposition],[48,7,2,undefined]);
assert.deepEqual(lotRelu.historique.map(h=>[h.avant,h.apres,h.propose]),[[0,45,true],[45,48,false]]);
console.log("Lot C : proposition, renvoi, validation et relevé conservés ; refus sans écriture ; un seul avancement par chantier.");
const final=await appel("conducteur",rp);
assert.equal(final.rapports[0].etat,"valide");
const lirePhoto=(role,ref,statut)=>appel(role,rp,{action:"photo",id,photo:ref},statut);
const [ref]=final.rapports[0].photos;
assert.ok(JSON.stringify(final).length<4000,"la liste ne transporte aucune photo");
assert.equal((await lirePhoto("conducteur",ref)).photo,photo);
assert.equal((await lirePhoto("chef",final.rapports[0].historique[0].photos[0])).photo,photo);
await lirePhoto("autre",ref,404);
await lirePhoto("sec",ref,403);
await lirePhoto("conducteur","photo:inconnue",404);
// une photo gardée est renvoyée par sa référence ; retirée d'un brouillon, elle disparaît de la base ; celle d'un autre rapport est refusée
const photosEnBase=()=>new Set(m.sql.exec("SELECT identifiant FROM lot_b_documents WHERE module = 'photos'").toArray().map(l=>l.identifiant)).size;
const avantPhotos=photosEnBase();
const {id:second}=await appel("chef",rp,{chantier:alpha,date:"2026-12-10",action:"enregistrer",photos:[photo,photo]});
const lireSecond=async()=>(await appel("chef",rp)).rapports.find(r=>r.id===second).photos;
const refs=await lireSecond();
await appel("chef",rp,{id:second,action:"enregistrer",photos:[ref]},409);
await appel("chef",rp,{id:second,action:"enregistrer",photos:[refs[1]]});
assert.deepEqual(await lireSecond(),[refs[1]]);
assert.equal(photosEnBase(),avantPhotos+1);
// réponse perdue : le nouvel essai retrouve le rapport, l'actualise s'il est en brouillon, et ne prétend jamais avoir reçu une correction
const essai={chantier:alpha,date:"2026-12-11",travaux:"Coulage",photos:[photo],envoi:crypto.randomUUID()};
const {id:troisieme}=await appel("chef",rp,{...essai,action:"enregistrer"});
assert.equal((await appel("chef",rp,{...essai,travaux:"Coulage dalle",action:"transmettre"})).id,troisieme);
assert.equal((await appel("chef",rp,{...essai,travaux:"Coulage dalle",action:"transmettre"})).id,troisieme);
await appel("chef",rp,{...essai,travaux:"Autre texte",action:"transmettre"},409);
await appel("chef",rp,{...essai,envoi:crypto.randomUUID(),action:"enregistrer"},409);
const recu=(await appel("chef",rp)).rapports.find(r=>r.id===troisieme);
assert.deepEqual([recu.travaux,recu.version,recu.etat],["Coulage dalle",1,"transmis"]);
// brouillon complété depuis la liste : l'ancien envoi, repris ensuite, ne l'écrase pas
const vieux={chantier:alpha,date:"2026-12-12",travaux:"Vieux",envoi:crypto.randomUUID()};
const {id:quatrieme}=await appel("chef",rp,{...vieux,action:"enregistrer"});
await appel("chef",rp,{id:quatrieme,action:"enregistrer",travaux:"Récent"});
await appel("chef",rp,{...vieux,action:"transmettre"},409);
const garde=(await appel("chef",rp)).rapports.find(r=>r.id===quatrieme);
assert.deepEqual([garde.travaux,garde.etat],["Récent","brouillon"]);
assert.deepEqual(final.effectifs,[{chantier:alpha,date,effectif:2}]);
assert.equal((await appel("sec",pt)).feuilles[0].etat,"verifie");
assert.equal((await appel("chef",sg)).signalements.find(s=>s.id===signal).etat,"resolu");
const taches = await appel("conducteur", "/taches", { action: "creer", texte: "[ESSAI] Contrôler le coffrage", pour: "chef@example.com" });
const tache = taches.taches.find(t => t.texte.includes("Contrôler le coffrage"));
assert.ok(tache);
await appel("chef", "/taches", { action: "accepter", id: tache.id });
await appel("chef", "/taches", { action: "terminer", id: tache.id });
await appel("conducteur", "/taches", { action: "valider", id: tache.id });
const agenda = "/agenda-commun?du=2026-12-14&au=2026-12-20";
await appel("conducteur", agenda, { action: "creer", titre: "[ESSAI] Réunion de chantier", genre: "reunion",
  chantier: alpha, debut: "2026-12-14T14:00", fin: "2026-12-14T15:00", participants: ["conducteur@example.com", "chef@example.com"] });
const exportTest=await coffre.essaiLire(true,"recette-lot-b");
assert.ok(exportTest.tables.find(t=>t.nom==="lot_b_documents" && t.lignes>0));
console.log("Worker et SQLite : rapports, PNG, pointage, signalement, droits, réouverture et export TEST contrôlés.");


if (process.env.SIGMA_ANCIEN_LOT_A && process.env.SIGMA_DOSSIER_CANDIDATE) {
  const { repeterCandidate } = await import("./candidate-restauration.mjs");
  const ouvrirSession = async c => {
    for (const [k, jeton] of Object.entries(jetons)) {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(jeton));
      c.creerSession(Buffer.from(digest).toString("hex"), k.toLowerCase() + "@example.com", Date.now() + 60_000);
    }
  };
  const consulter = async (version, c, baseRetour, avecB) => {
    const local = { ...env, BASE_ESSAI: baseRetour, COFFRE: {
      idFromName: nom => { assert.equal(nom, baseRetour); return nom; }, get: () => c,
    } };
    const lire = (role, route, statut=200) => appel(role, route, undefined, statut, local, version);
    const tachesChef = await lire("chef", "/taches");
    assert.equal(tachesChef.taches.find(t => t.id === tache.id).etat, "faite");
    assert.equal((await lire("chef", agenda)).rdv[0].titre, "[ESSAI] Réunion de chantier");
    if (avecB) {
      const restitue = (await lire("conducteur", rp)).rapports[0];
      assert.equal(restitue.etat, "valide");
      assert.deepEqual(restitue.photos, final.rapports[0].photos);
      assert.equal((await lire("sec", pt)).feuilles[0].etat, "verifie");
      assert.equal((await lire("conducteur", sg)).signalements.find(s => s.id === signal).etat, "resolu");
    } else await lire("chef", rp, 404);
  };
  await repeterCandidate({ dossier: process.env.SIGMA_DOSSIER_CANDIDATE,
    cheminAncien: process.env.SIGMA_ANCIEN_LOT_A, exportTest, env, Coffre, worker, consulter, ouvrirSession });
}
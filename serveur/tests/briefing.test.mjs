// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
import { briefingDuJour, collecter } from "../src/proactif.js";
const auj=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris"}).format(new Date()); const dec=(n)=>{const d=new Date(auj+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
let T=[],R={},B={},P={},conso=[],n=0;
const comptes={"m@x":{email:"m@x",nom:"CONDUCTEUR TEST",profil:"conducteur",actif:1,droits:"{}"}};
const coffre={ listerComptes:()=>Object.values(comptes), lireCompte:(e)=>comptes[e]||null, porteeAgenda:()=>null,
 listerTaches:(e)=>T.filter(t=>!e||t.pour===e||t.auteur===e), lireAvis:()=>[], lireAvisRecents:()=>[],
 lirePartage:(c)=>P[c]?{valeur:JSON.stringify(P[c]),modifie:1}:null,
 lireReglage:(c)=>R[c]??null, ecrireReglage:(c,v)=>{R[c]=v},
 lireBriefing:(p,j)=>B[p+j]||null, dernierBriefing:()=>null, marquerBriefingLu:(p,j)=>{B[p+j].lu=1},
 ecrireBriefing:(p,j,texte,auteur,ind,dep)=>{B[p+j]={pour:p,jour:j,texte,auteur,indisponibles:ind,depuis:B[p+j]?B[p+j].depuis:dep,cree:Date.now(),lu:0,versions:(B[p+j]?.versions||0)+1}},
 noterConso:async(...a)=>{conso.push(a)} };
globalThis.fetch=async(u)=>{ u=String(u); if(u.includes("geocoding")) return {json:async()=>({results:[{country_code:"FR",latitude:43.4,longitude:1.7}]})}; if(u.includes("forecast")) return {json:async()=>({daily:{time:[auj,dec(1)],precipitation_sum:[0.2,18],wind_gusts_10m_max:[30,72],temperature_2m_min:[4,-1],temperature_2m_max:[11,8]}})}; throw new Error("réseau "+u); };
const env={ADRESSES_AUTORISEES:"d@x"};
const tous={administration:true,finances:true,montants:true,chantiers:true,livraisons:true,affectations:true,administratif:true};
const dir={email:"d@x",nom:"Direction",profil:"direction",droits:tous}, max={email:"m@x",nom:"CONDUCTEUR TEST",profil:"conducteur",droits:{chantiers:true,livraisons:true,affectations:true}}, sec={email:"s@x",nom:"Test",profil:"secretaire",droits:{}};
const t=(o)=>T.push({id:++n,priorite:0,limite:"",fait:0,cree:1,modifie:1,pris:0,note:"",...o});
t({texte:"Vérifier les quantités de béton",auteur:"d@x",pour:"m@x",limite:dec(-1)}); t({texte:"Commander les aciers",auteur:"d@x",pour:"m@x",pris:Date.now(),note:"j'attends le plan"}); t({texte:"Appeler le notaire",auteur:"d@x",pour:"d@x",limite:auj});
P.chantiers=[{id:"c1aaaaaa",nom:"Chantier test A",lieu:"Testville",avancement:38,statut:"en_cours"},{id:"c2aaaaaa",nom:"Chantier test B",lieu:"",avancement:90,statut:"arret"}];
P.livraisons=[{id:"l1aaaaaa",date:dec(1),fournisseur:"Fournisseur X",materiaux:"Planchers zone 2",chantier:"Chantier test A",statut:"prevue"},{id:"l2aaaaaa",date:dec(-2),fournisseur:"",materiaux:"Blocs",chantier:"Chantier test B",statut:"retard"}];
P.alertes=[{id:"a1aaaaaa",chantier:"Chantier test A",texte:"Pieux non terminés",niveau:"bloquant"}];
P.planning=[{id:"p1aaaaaa",chantier:"Chantier test A",lot:"Lot 2",debut:dec(1),fin:dec(6)}];
const b1=await briefingDuJour(env,coffre,dir,{ville:"Albi"}); console.log("=== DIRECTION ("+b1.redige_par+")\n"+b1.texte+"\nindisponibles:",b1.indisponibles);
const b2=await briefingDuJour(env,coffre,max); console.log("\n=== CONDUCTEUR\n"+b2.texte);
const cs=await collecter(env,coffre,sec); console.log("\n=== SECRETAIRE sans droits : rubriques",cs.faits.map(f=>f.rubrique));
console.log("finances vues par le conducteur ?",/Facture|€/.test(b2.texte));
// le lendemain : changements
const cle=Object.keys(B).find(k=>k.startsWith("d@x")); delete B[cle];
T[0].fait=Date.now(); T[1].note="plan reçu, commande passée"; P.chantiers[0].avancement=45; P.livraisons[0].statut="confirmee"; t({texte:"Nouvelle tâche",auteur:"d@x",pour:"m@x"});
const b3=await briefingDuJour(env,coffre,dir); console.log("\n=== CHANGEMENTS",b3.depuis);
const b4=await briefingDuJour(env,coffre,dir); console.log("relu sans recalcul:",b4.cree===b3.cree);
for(let i=0;i<4;i++){ try{ await briefingDuJour(env,coffre,dir,{refaire:true}); console.log("refait",i+1); }catch(e){ console.log("refaire",i+1,"REFUS",e.statut,e.message); } }

// --- comptes dont les permissions restent à configurer : un rappel pour la direction seulement, sans nom ni adresse
{
  const assert = (await import("node:assert/strict")).default;
  const { LONGUEUR_BRIEFING } = await import(new URL("../src/proactif.js", import.meta.url).href);
  // le rappel est une phrase fixe, à part des faits : rien de ces comptes ne part vers la rédaction par l'IA
  const rubrique = async (c) => { const x = await collecter(env, coffre, c); assert.ok(!JSON.stringify(x.faits).match(/configurer/i), "jamais dans les faits donnés à l'IA"); return x.rappel ? { lignes: [x.rappel] } : undefined; };
  comptes["s@x"] = { email: "s@x", nom: "SECRETAIRE TEST", profil: "secretaire", actif: 1, droits: "{}" };
  comptes["parti@x"] = { email: "parti@x", nom: "PARTI", profil: "secretaire", actif: 0, droits: "{}" };
  comptes["chef@x"] = { email: "chef@x", nom: "CHEF TEST", profil: "chef", actif: 1, droits: "{}" };
  const r = await rubrique(dir);
  assert.ok(r, "la direction est prévenue");
  assert.equal(r.lignes.length, 1, "une seule ligne, quel que soit le nombre de comptes");
  assert.match(r.lignes[0], /^Rappel pour la direction : 2 comptes actifs restent à configurer \(1 conducteur de travaux, 1 secrétaire de direction et comptable\)\. /);
  // accord au pluriel
  comptes["s2@x"] = { email: "s2@x", nom: "SECRETAIRE TEST 2", profil: "secretaire", actif: 1, droits: "{}" };
  assert.match((await rubrique(dir)).lignes[0], /3 comptes actifs restent à configurer \(1 conducteur de travaux, 2 secrétaires de direction et comptables\)/);
  // le rappel figure dans le briefing enregistré, entier et à la fin, même quand l'IA rend un texte trop long ;
  // et rien de ces comptes n'est envoyé au modèle : ni nombre, ni nom, ni adresse
  {
    const ancienFetch = globalThis.fetch; let envoye = "";
    const long = Array.from({ length: 60 }, (_, i) => `Phrase d'essai numéro ${i} du briefing rédigé.`).join(" ");
    globalThis.fetch = async (u, init) => { if (!String(u?.url || u).includes("anthropic")) return ancienFetch(u, init); envoye += typeof init?.body === "string" ? init.body : await u.clone?.().text?.() || ""; return new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "text", text: long }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { "content-type": "application/json" } }); };
    const jour = "2031-01-06", appels = conso.length;
    const b = await briefingDuJour({ ...env, ANTHROPIC_API_KEY: "cle-d-essai" }, coffre, dir, { jour });
    globalThis.fetch = ancienFetch;
    const attendu = (await collecter(env, coffre, dir)).rappel;
    assert.equal(b.redige_par, "ia"); assert.ok(long.length > LONGUEUR_BRIEFING + 500, "le texte rendu par l'IA dépassait largement la limite");
    assert.ok(b.texte.endsWith("\n\n" + attendu), "rappel entier, en dernier : " + b.texte.slice(-200));
    assert.ok(b.texte.length <= LONGUEUR_BRIEFING && b.texte.length > LONGUEUR_BRIEFING - 120, `briefing coupé à la limite de lecture, rappel compris (${b.texte.length})`);
    assert.match(b.texte.slice(0, -attendu.length).trim(), /[.!?]$/, "le texte de l'IA est coupé à une fin de phrase");
    assert.ok(envoye.length > 200 && !/configurer|SECRETAIRE TEST|s2?@x/i.test(envoye), "rien des comptes à configurer ne part vers le modèle");
    assert.equal(conso.length, appels + 1, "un seul appel à l'IA, comme pour tout briefing : le rappel n'en ajoute aucun");
  }
  delete comptes["s2@x"];
  assert.ok(!/@|TEST|PARTI/.test(r.lignes[0]), "ni nom ni adresse dans ce qui part vers la rédaction du briefing");
  assert.equal(await rubrique(max), undefined, "un conducteur n'en est pas informé");
  assert.equal(await rubrique(sec), undefined, "une secrétaire non plus");
  comptes["m@x"].droits = JSON.stringify({ _revu: true });
  assert.match((await rubrique(dir)).lignes[0], /^Rappel pour la direction : un compte actif reste à configurer \(1 secrétaire de direction et comptable\)\. /);
  comptes["s@x"].droits = JSON.stringify({ _revu: true, an_import: true });
  assert.equal(await rubrique(dir), undefined, "décisions enregistrées : le rappel disparaît");
  console.log("briefing : rappel des comptes à configurer conforme");
}

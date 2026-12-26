// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
import assert from "node:assert/strict";
const R0=new URL("../src/", import.meta.url).href;
const { traitementProgramme, journalProgramme, reglerProgramme, reglagesProgramme, bilanProgramme, briefingPrevu, joursFeries } = await import(R0+"proactif.js");
const { lireConsommation } = await import(R0+"conso.js");
// jours fériés 2026 et 2027
assert.deepEqual(joursFeries(2026),["2026-01-01","2026-04-06","2026-05-01","2026-05-08","2026-05-14","2026-05-25","2026-07-14","2026-08-15","2026-11-01","2026-11-11","2026-12-25"]);
assert.ok(joursFeries(2027).includes("2027-03-29")&&joursFeries(2027).includes("2027-05-06"));
let R={},B={},conso=[],avis=[];
const comptes={"m@x":{email:"m@x",nom:"Max",profil:"conducteur",actif:1,droits:"{}"},"e@x":{email:"e@x",nom:"Secretaire",profil:"secretaire",actif:1,droits:"{}"}};
for(const k of ["k1","k2","k3"]) comptes[k+"@x"]={email:k+"@x",nom:k,profil:"chef",actif:1,droits:JSON.stringify({_chantiers:[]})};
const coffre={ listerComptes:()=>Object.values(comptes), lireCompte:(e)=>comptes[e]||null, porteeAgenda:()=>null, listerTaches:()=>[], lireAvis:()=>[], lireAvisRecents:()=>[], lirePartage:()=>null,
 lireReglage:(c)=>R[c]??null, ecrireReglage:(c,v)=>{R[c]=v}, lireBriefing:(p,j)=>B[p+j]||null, dernierBriefing:()=>null,
 ecrireBriefing:(p,j,texte,auteur,ind,dep)=>{ assert.ok(!B[p+j],"jamais deux fois : "+p+j); B[p+j]={pour:p,jour:j,texte,auteur,indisponibles:ind,depuis:dep,cree:Date.now(),lu:0,versions:1}},
 noterConso:async(...a)=>{conso.push(a)}, creerAvis:async(p,x)=>{avis.push([p,x])}, lireConso:()=>[], totalConso:()=>({nombre:0,entree:0}), dernierJourConso:()=>null, tailleBase:()=>1000 };
globalThis.fetch=async()=>({json:async()=>({})});
const env={ADRESSES_AUTORISEES:"d@x"};
const T=(jour,h,m)=>Date.parse(jour+"T"+String(h-1).padStart(2,"0")+":"+String(m).padStart(2,"0")+":00Z"); // heure de Paris en hiver
const journee=async(jour,de=[5,50],a=[8,0])=>{ const r=[]; for(let t=T(jour,...de); t<=T(jour,...a); t+=5*60000){ const l=await traitementProgramme(env,coffre,t); if(l) r.push(new Date(t+3600000).toISOString().slice(11,16)+" "+l.pour.split("@")[0]+":"+l.etat); } return r; };
// mercredi 2 décembre 2026 : trois chefs à la même heure, servis l'un après l'autre, personne d'oublié, aucun doublon
const mer=await journee("2026-12-02"); console.log("mercredi :",mer.join(" | "));
assert.deepEqual(mer,["06:00 d:ok","06:15 m:ok","06:30 k1:ok","06:35 k2:ok","06:40 k3:ok","07:30 e:ok"]);
// une personne demande son briefing elle-même avant l'heure : noté « déjà prêt », pas refait
B["m@x2026-12-03"]={pour:"m@x",jour:"2026-12-03",texte:"x",auteur:"ia",indisponibles:"[]",depuis:"[]",cree:1,lu:0,versions:1};
const jeu=await journee("2026-12-03"); assert.ok(!jeu.some(x=>x.includes(" m:"))); assert.equal((await journalProgramme(coffre)).filter(x=>x.jour==="2026-12-03"&&x.pour==="m@x")[0].etat,"deja");
// samedi et dimanche : rien par défaut ; vendredi 25 décembre (férié) : rien
assert.deepEqual(await journee("2026-12-05"),[]); assert.deepEqual(await journee("2026-12-06"),[]); assert.deepEqual(await journee("2026-12-25"),[]);
// réglages par personne : heure, jours, arrêt, congés, samedi travaillé, fériés
await reglerProgramme(coffre,{utilisateur:{email:"k1@x",heure:"06:10",jours_en_plus:["2026-12-12"]}});
await reglerProgramme(coffre,{utilisateur:{email:"k2@x",actif:false}});
await reglerProgramme(coffre,{utilisateur:{email:"k3@x",conges:[{du:"2026-12-07",au:"2026-12-11"},{du:"x",au:"y"}]}});
await reglerProgramme(coffre,{utilisateur:{email:"e@x",jours:[1,2,4],feries:true}});
const rg=await reglagesProgramme(coffre); assert.equal(rg.utilisateurs["k3@x"].conges.length,1);
const lun=await journee("2026-12-07"); console.log("lundi réglé :",lun.join(" | "));
assert.deepEqual(lun,["06:00 d:ok","06:10 k1:ok","06:15 m:ok","07:30 e:ok"]);
assert.deepEqual(await journee("2026-12-09"),["06:00 d:ok","06:10 k1:ok","06:15 m:ok"]); // mercredi : pas Secretaire (lundi, mardi, jeudi)
assert.deepEqual(await journee("2026-12-12"),["06:10 k1:ok"]); // samedi travaillé pour k1 seulement
assert.equal(briefingPrevu(rg,"e@x","secretaire","2026-12-24"),"07:30"); assert.equal(briefingPrevu(rg,"m@x","conducteur","2026-12-25"),null);
assert.equal(briefingPrevu(rg,"k3@x","chef","2026-12-14"),"06:30"); // retour de congés
await journee("2026-12-04"); await journee("2026-12-08");
// bilan : prévus = réalisés + déjà prêts, aucun oubli, aucun doublon
const j=await journalProgramme(coffre), cs=Object.values(comptes).concat([{email:"d@x",profil:"direction",actif:true}]);
const b=bilanProgramme(j,T("2026-12-09",9,0),rg,cs.map(c=>({...c,actif:!!c.actif})));
console.log("bilan",JSON.stringify(b)); assert.deepEqual(b.oublies,[]); assert.equal(b.doublons,0); assert.ok(b.prevus<=b.reussis+b.deja_prets); // (les réglages ont changé en cours de semaine)
// un oubli est bien détecté s'il manque une ligne
const j2=j.filter(x=>!(x.jour==="2026-12-07"&&x.pour==="k1@x")); assert.deepEqual(bilanProgramme(j2,T("2026-12-09",9,0),rg,cs.map(c=>({...c,actif:!!c.actif}))).oublies,["2026-12-07 k1@x"]);
// passages comptés, et page de consommation
assert.ok(conso.filter(c=>c[1]==="passage").length>100);
const c=await lireConsommation(env,coffre); assert.equal(c.utilisateurs.length,6); assert.equal(c.utilisateurs.find(u=>u.email==="k2@x").actif,false); assert.equal(c.utilisateurs.find(u=>u.email==="k1@x").heure,"06:10");
console.log("Réglages par personne et observation OK");

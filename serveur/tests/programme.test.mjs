// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
import "./horloge.mjs";
import assert from "node:assert/strict";
import { briefingDuJour, collecter, traitementProgramme, journalProgramme, reglerProgramme, reglagesProgramme, bilanProgramme } from "../src/proactif.js";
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

const { lireConsommation, reglerSeuil } = await import(new URL("../src/conso.js", import.meta.url).href);
comptes["k@x"]={email:"k@x",nom:"Chef",profil:"chef",actif:1,droits:JSON.stringify({_chantiers:["c1aaaaaa"]})};
comptes["off@x"]={email:"off@x",nom:"Parti",profil:"conducteur",actif:0,droits:"{}"};
coffre.creerAvis=async(p,x)=>{avis.push([p,x])}; const avis=[];
comptes["e@x"]={email:"e@x",nom:"Secretaire",profil:"secretaire",actif:1,droits:"{}"};
// heure de Paris, été comme hiver : 6 h à Paris = 5 h UTC en hiver, 4 h UTC en été
const hiver=(h,m)=>Date.parse(auj+"T"+String(h-1).padStart(2,"0")+":"+String(m).padStart(2,"0")+":00Z");
const passe=async(h,m)=>{ const l=await traitementProgramme(env,coffre,hiver(h,m)); return l?l.pour+":"+l.etat:"rien"; };
if(new Intl.DateTimeFormat("en",{timeZone:"Europe/Paris",timeZoneName:"short"}).format(new Date()).includes("+1")||true){
  const r=[]; for(const [h,m] of [[5,55],[6,0],[6,5],[6,15],[6,20],[6,30],[6,35],[7,25],[7,30],[7,35]]) r.push(h+"h"+String(m).padStart(2,"0")+" "+await passe(h,m));
  console.log(r.join(" | "));
  assert.deepEqual(r.map(x=>x.split(" ")[1]),["rien","d@x:ok","rien","m@x:ok","rien","k@x:ok","rien","rien","e@x:ok","rien"]);
}
// été : même heure de Paris, une heure plus tôt en UTC
{ const B2={}; const c2={...coffre,lireBriefing:(p,j)=>B2[p+j]||null,ecrireBriefing:(p,j,texte,a,ind,dep)=>{B2[p+j]={pour:p,jour:j,texte,auteur:a,indisponibles:ind,depuis:dep,cree:1,lu:0,versions:1}},lireReglage:(c)=>c.includes("essais")||c.includes("journal")?null:R[c]??null,ecrireReglage:()=>{}};
  const avant=await traitementProgramme(env,c2,Date.parse("2026-07-01T03:55:00Z")), apres=await traitementProgramme(env,c2,Date.parse("2026-07-01T04:00:00Z"));
  assert.equal(avant,null); assert.equal(apres.pour,"d@x"); console.log("été : 5 h 55 rien, 6 h 00", apres.pour); }
assert.ok(!Object.keys(B).some(k=>k.startsWith("off@x")),"compte désactivé : pas de briefing");
assert.ok(!/Chantier test B/.test(Object.entries(B).find(([k])=>k.startsWith("k@x"))[1].texte),"le chef ne lit rien d'un autre chantier");
// doublon : rien n'est refait le même jour
assert.equal(await passe(8,0),"rien");
// horaires réglables et arrêt immédiat
for(const k of Object.keys(B)) delete B[k]; for(const k of Object.keys(R)) if(k.includes("essais")) delete R[k];
await reglerProgramme(coffre,{horaires:{direction:"07:00",chef:"99:99"}}); assert.deepEqual((await reglagesProgramme(coffre)).horaires,{direction:"07:00",conducteur:"06:15",chef:"06:30",secretaire:"07:30"});
assert.equal(await passe(6,20),"m@x:ok"); assert.equal(await passe(6,25),"rien"); assert.equal(await passe(7,0),"d@x:ok");
await reglerProgramme(coffre,{actif:false}); assert.equal(await passe(8,30),"rien"); await reglerProgramme(coffre,{actif:true}); assert.equal(await passe(8,30),"k@x:ok");
// échec : la direction est prévenue une fois, la personne est reprise, trois essais au plus
const vrai=coffre.ecrireBriefing; coffre.ecrireBriefing=(p,...a)=>{ if(p==="e@x") throw new Error("panne"); return vrai(p,...a); };
const e=[]; for(const m of [35,40,45,50,55]) e.push(await passe(8,m)); console.log(e.join(" | "));
assert.deepEqual(e,["e@x:erreur","e@x:erreur","e@x:erreur","rien","rien"]); assert.equal(avis.filter(a=>/échec/.test(a[1])).length,1); assert.equal(avis[0][0],"d@x");
// coupure : une ligne restée « en cours » devient « coupé », avec notification
const jl=JSON.parse(R["proactif:programme:journal"]); jl.unshift({quand:hiver(8,56),jour:auj,pour:"m@x",etat:"en_cours"}); R["proactif:programme:journal"]=JSON.stringify(jl);
await passe(9,5); const j2=await journalProgramme(coffre); assert.equal(j2[0].etat,"coupe"); assert.equal(avis.filter(a=>/interrompu/.test(a[1])).length,1);
const bilan=bilanProgramme(j2,hiver(9,6)); console.log("bilan",JSON.stringify(bilan)); assert.equal(bilan.coupes,1); assert.equal(bilan.erreurs,3); assert.ok(bilan.reussis>=7);
coffre.ecrireBriefing=vrai;
// consommation
coffre.totalConso=()=>({nombre:0,entree:0}); coffre.dernierJourConso=()=>null; coffre.lireConso=()=>[{jour:auj,type:"sigma",nombre:40,entree:2000000,sortie:200000},{jour:auj,type:"facture",nombre:10,entree:100000,sortie:20000},{jour:auj,type:"voix",nombre:30,entree:1500000,sortie:0}];
coffre.tailleBase=()=>800*1024*1024;
await reglerSeuil(coffre,{seuil:"5"});
const c=await lireConsommation(env,coffre);
console.log(JSON.stringify({cout:c.mois[0].cout_estime,prevision:c.prevision,seuil:c.seuil,alertes:c.alertes,stock:Math.round(c.stockage.octets/1048576)+" Mo"}));
assert.equal(c.mois[0].cout_estime.ia,arr((2000000*0.1+200000*0.5+100000*0.1+20000*0.5)/1e6)); assert.equal(c.mois[0].cout_estime.voix,8); assert.ok(c.alertes.length>=2); assert.ok(c.bilan&&c.reglages_programme.horaires.conducteur==="06:15");
function arr(v){return Math.round(v*100)/100}
console.log("Programmé et consommation OK");

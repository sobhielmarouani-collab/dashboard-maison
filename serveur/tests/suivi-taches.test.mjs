// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
import { agirTache, lireTaches, tachesPourSigma, suivrePourSigma, avisPourSigma } from "../src/taches.js";
let T=[],A=[],n=0,na=0;
const comptes={"d@x":{email:"d@x",nom:"Direction",profil:"direction",actif:true},"m@x":{email:"m@x",nom:"Maxime",profil:"conducteur",actif:true},"s@x":{email:"s@x",nom:"Sec",profil:"secretaire",actif:true}};
const coffre={ listerComptes:()=>Object.values(comptes).filter(c=>c.email!=="d@x").map(c=>({...c,actif:1,droits:"{}"})), lireCompte:(e)=>comptes[e]&&e!=="d@x"?{...comptes[e],actif:1,droits:"{}"}:null,
 listerTaches:(e)=>T.filter(t=>!e||t.pour===e||t.auteur===e), lireTache:(i)=>T.find(t=>t.id===i)||null,
 creerTache:(texte,auteur,pour,priorite,limite,fait=0)=>{T.push({id:++n,texte,auteur,pour,priorite,limite,fait,cree:1,modifie:1,pris:0,note:""});return n},
 envoyerTache(t, _envoi, avis, journal) { this.creerTache(t.texte, t.auteur, t.pour, t.priorite, t.limite, 0, t.genre); if (avis) this.creerAvis(t.pour, avis); if (journal) this.noter?.(t.auteur, journal.action, journal.detail); return "creee"; },
 cocherTache:(i,f)=>{T.find(t=>t.id===i).fait=f?Date.now():0}, accepterTache:(i)=>{T.find(t=>t.id===i).pris=Date.now()}, noterTache:(i,x)=>{T.find(t=>t.id===i).note=x},
 modifierTache:()=>{}, supprimerTache:(i)=>{T=T.filter(t=>t.id!==i)},
 creerAvis:(pour,texte)=>{A.push({id:++na,pour,texte,quand:1,lu:0})}, lireAvis:(p)=>A.filter(a=>a.pour===p&&!a.lu), lireAvisRecents:(p)=>A.filter(a=>a.pour===p), marquerAvisLus:(p)=>{A.forEach(a=>{if(a.pour===p)a.lu=1})}, noter:()=>{} };
const env={ADRESSES_AUTORISEES:"d@x"};
const dir={email:"d@x",nom:"Direction",profil:"direction",droits:{administration:true}}, max={email:"m@x",nom:"Maxime",profil:"conducteur",droits:{}}, sec={email:"s@x",nom:"Sec",profil:"secretaire",droits:{}};
const essai=async(nom,f)=>{ try{ const r=await f(); console.log(nom,"→",r===undefined?"ok":r); }catch(e){ console.log(nom,"REFUS",e.statut,e.message); } };
await essai("1 direction donne",()=>agirTache(env,coffre,dir,{action:"creer",texte:"Vérifier les quantités de béton pour Testville",pour:"m@x",limite:"2026-11-30"}));
await agirTache(env,coffre,dir,{action:"creer",texte:"Commander les aciers du plancher",pour:"m@x"});
await essai("2 avis pour Maxime (Sigma)",()=>avisPourSigma(coffre,max));
await essai("   déjà lus ensuite",()=>avisPourSigma(coffre,max));
await essai("3 Maxime accepte à la voix",()=>suivrePourSigma(env,coffre,max,{tache:"béton Testville",action:"accepter"}));
await essai("   secrétaire accepte la tâche d'un autre",()=>agirTache(env,coffre,sec,{action:"accepter",id:1}));
await essai("   direction accepte à sa place",()=>agirTache(env,coffre,dir,{action:"accepter",id:1}));
await essai("4 avis pour la direction",()=>avisPourSigma(coffre,dir));
await essai("   point d'avancement",()=>suivrePourSigma(env,coffre,max,{tache:"aciers",action:"note",note:"j'attends le plan de ferraillage"}));
await essai("   tâche ambiguë",()=>suivrePourSigma(env,coffre,max,{tache:"les",action:"terminer"}));
console.log("--- où en est Maxime ?\n"+await tachesPourSigma(env,coffre,dir));
await essai("5 Maxime termine",()=>suivrePourSigma(env,coffre,max,{tache:"quantités béton",action:"terminer"}));
await essai("6 avis pour la direction",()=>avisPourSigma(coffre,dir));
console.log("--- côté Maxime\n"+await tachesPourSigma(env,coffre,max));
const v=await lireTaches(env,coffre,dir); console.log("champs",JSON.stringify(v.taches[0]).slice(0,330), v.avis_recents.length);

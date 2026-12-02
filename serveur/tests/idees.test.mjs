// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
import { listerIdees, agirIdee } from "../src/idees.js";
let T=[],n=0;
const coffre={ listerIdees:(a)=>T.filter(l=>!a||l.auteur===a).slice().reverse(), lireIdee:(i)=>T.find(l=>l.id===i)||null, creerIdee:(a,nom,t)=>{T.push({id:++n,auteur:a,auteur_nom:nom,texte:t,quand:1,etat:"nouvelle"})}, etatIdee:(i,e)=>{T.find(l=>l.id===i).etat=e}, supprimerIdee:(i)=>{T=T.filter(l=>l.id!==i)} };
const dir={email:"d@x",nom:"",droits:{administration:true}}, c1={email:"c@x",nom:"Max",droits:{}}, c2={email:"s@x",nom:"Sec",droits:{}};
const essai=async(nom,f)=>{ try{ await f(); console.log(nom,"ok"); }catch(e){ console.log(nom,"REFUS",e.statut,e.message); } };
await essai("crée c1",()=>agirIdee(coffre,c1,{action:"creer",texte:"  Ajouter <b>un</b> bouton  météo chantier "}));
await essai("crée c2",()=>agirIdee(coffre,c2,{action:"creer",texte:"Idée de la secrétaire"}));
await essai("vide",()=>agirIdee(coffre,c1,{action:"creer",texte:" "}));
console.log("c1 voit",JSON.stringify(await listerIdees(coffre,c1)));
console.log("dir voit",(await listerIdees(coffre,dir)).idees.length,(await listerIdees(coffre,dir)).nouvelles);
await essai("c1 change état",()=>agirIdee(coffre,c1,{action:"etat",id:1,etat:"faite"}));
await essai("c1 supprime celle de c2",()=>agirIdee(coffre,c1,{action:"supprimer",id:2}));
await essai("dir retient 1",()=>agirIdee(coffre,dir,{action:"etat",id:1,etat:"retenue"}));
await essai("c1 supprime la sienne déjà retenue",()=>agirIdee(coffre,c1,{action:"supprimer",id:1}));
await essai("c2 supprime la sienne",()=>agirIdee(coffre,c2,{action:"supprimer",id:2}));
await essai("dir supprime 1",()=>agirIdee(coffre,dir,{action:"supprimer",id:1}));
console.log("reste",T.length);

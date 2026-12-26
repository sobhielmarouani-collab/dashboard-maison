// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
import { lirePhotos, ecrirePhoto, ecrirePartage, lirePartage } from "../src/partage.js";
const P={}, F={};
const coffre={ noter:()=>{}, remplacerPartage(c,attendue,v){ if((this.lirePartage(c)?.valeur??null)!==attendue) return false; this.ecrirePartage(c,v); return true; }, lirePartage:(c)=>P[c]||null, ecrirePartage:(c,v)=>{P[c]={valeur:v,modifie:1}}, lirePhotos:(ids)=>Object.fromEntries(ids.filter(i=>F[i]).map(i=>[i,F[i]])), ecrirePhoto:(i,d)=>{F[i]=d}, supprimerPhoto:(i)=>{delete F[i]}, purgerPhotos:(g)=>{for(const i of Object.keys(F)) if(!g.includes(i)) delete F[i]} };
const cond={email:"c@x",profil:"conducteur",droits:{chantiers:true}}, sec={email:"s@x",profil:"secretaire",droits:{}};
const essai=async(n,f)=>{ try{ console.log(n,JSON.stringify(await f())); }catch(e){ console.log(n,"REFUS",e.statut,e.message); } };
await ecrirePartage(coffre,cond,{cle:"chantiers",changements:[{apres:{id:"aaaaaa11",nom:"A",photo:123}},{apres:{id:"bbbbbb22",nom:"B"}}]});
console.log(P.chantiers.valeur);
const img="data:image/jpeg;base64,AAAA";
await essai("pose",()=>ecrirePhoto(coffre,cond,{id:"aaaaaa11",image:img}));
await essai("inconnu",()=>ecrirePhoto(coffre,cond,{id:"zzzzzz99",image:img}));
await essai("sans droit",()=>ecrirePhoto(coffre,sec,{id:"aaaaaa11",image:img}));
await essai("lecture sans droit",()=>lirePhotos(coffre,sec,["aaaaaa11"]));
await essai("svg",()=>ecrirePhoto(coffre,cond,{id:"aaaaaa11",image:"data:image/svg+xml;base64,AAAA"}));
await essai("script",()=>ecrirePhoto(coffre,cond,{id:"aaaaaa11",image:'data:image/jpeg;base64,AA"><script>'}));
await essai("lourd",()=>ecrirePhoto(coffre,cond,{id:"aaaaaa11",image:"data:image/jpeg;base64,"+"A".repeat(160000)}));
await essai("lit",()=>lirePhotos(coffre,cond,["aaaaaa11","bbbbbb22","../x"]));
await ecrirePartage(coffre,cond,{cle:"chantiers",changements:[{avant:JSON.parse(P.chantiers.valeur)[0],apres:null}]});
await essai("après suppression du chantier",()=>lirePhotos(coffre,cond,["aaaaaa11"]));

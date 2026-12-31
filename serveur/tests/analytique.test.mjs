// Test de non-régression du serveur SIGMA. Données entièrement fictives. Lancement : npm test (dans serveur/).
import { lireAnalytique, lireFactures, agirAnalytique, lireOriginal, lireHistorique, analytiquePourSigma } from "../src/analytique.js";
let P={chantiers:[{id:"c1aaaaaa",nom:"Opération A",lieu:"Ville A",avancement:10,statut:"en_cours"},{id:"c2aaaaaa",nom:"Opération B",lieu:"",avancement:0,statut:"en_cours"}]},R={},F={},FI={},RG={},FICHES={},H=[],conso=0;
const coffre={ lirePartage:(c)=>P[c]?{valeur:JSON.stringify(P[c]),modifie:1}:null, ecrirePartage:(c,v)=>{P[c]=JSON.parse(v)}, lireReglage:(c)=>R[c]??null, ecrireReglage:(c,v)=>{R[c]=v}, noter:()=>{}, noterConso:async()=>{conso++},
 anLireFiches:()=>Object.values(FICHES), anEcrireFiche:(id,adresse,reference,alias,marche,budgets,archive)=>{FICHES[id]={id,adresse,reference,alias,marche,budgets,archive}},
 totalConso:()=>({nombre:0,entree:0}), compterDemande:()=>({accepte:true}), anTotaux(){ const v=Object.values(F).filter(f=>f.etat==="validee"), par=(l,k)=>Object.values(l.reduce((m,x)=>{ const c=JSON.stringify(k(x)); (m[c]||={...k(x),total:0}).total+=x.ht??x.total_ht; return m; },{})).sort((x,y)=>y.total-x.total); return { validees:{n:v.length,total:v.reduce((s,f)=>s+f.total_ht,0)}, attente:Object.values(F).filter(f=>["a_valider","doublon"].includes(f.etat)).length, fournisseurs:par(v,f=>({fournisseur:f.fournisseur})).slice(0,6), affectations:par(v.flatMap(f=>JSON.parse(f.lignes)),l=>({chantier:l.chantier,categorie:l.categorie})) }; }, remplacerPartage(c,attendue,v){ if((this.lirePartage(c)?.valeur??null)!==attendue) return false; this.ecrirePartage(c,v); return true; }, anListerFactures:()=>({factures:Object.values(F),suite:null}), anLireFacture:(id)=>F[id]||null, anFactureParHash:(h)=>Object.values(F).find(f=>f.hash===h)||null,
 anDoublon:(cle,num,t)=>Object.values(F).find(f=>f.cle===cle&&f.numero===num&&Math.abs(f.total_ht-t)<.02&&f.etat!=="rejetee")||null,
 anEcrireFacture:(f,maj,suivi)=>{F[f.id]={...(F[f.id]||{cree:1}),...f,maj:2,...(suivi?{suivi:suivi.neuf}:{})};return true}, anEtat:(id,e,vue,suivi)=>{F[id].etat=e;F[id].suivi=suivi;return true}, anSuivi:(id,v)=>{F[id].suivi=v;return true}, anSupprimerFacture:(id)=>{delete F[id]},
 anEcrireFichier:(h,p)=>{FI[h]=p}, anLireFichier:(h)=>FI[h]||null, anListerRegles:()=>Object.values(RG), anLireRegle:(c)=>RG[c]||null, anEcrireRegle:(cle,fournisseur,chantier,categorie)=>{RG[cle]={cle,fournisseur,chantier,categorie}}, anSupprimerRegle:(c)=>{delete RG[c]},
 anNoter:(facture,qui,action,detail)=>{H.push({facture,qui,action,detail,quand:1})}, anLireHistorique:(id)=>H.filter(h=>h.facture===id) };
let reponseIA={};
globalThis.fetch=async(u,o)=>{ const corps=JSON.parse(o.body); if(!corps.messages[0].content[0].source.data.startsWith("JVBER")) throw new Error("pdf absent"); if(!/id c1aaaaaa : Opération A, Ville A/.test(corps.messages[0].content[1].text)) throw new Error("liste des chantiers absente");
  return new Response(JSON.stringify({id:"m",type:"message",role:"assistant",model:"x",content:[{type:"tool_use",id:"t",name:"enregistrer_facture",input:reponseIA}],stop_reason:"tool_use",usage:{input_tokens:3000,output_tokens:400}}),{status:200,headers:{"content-type":"application/json"}}); };
const env={ANTHROPIC_API_KEY:"test"}, dir={email:"d@x",profil:"direction",droits:{finances:true,an_import:true,an_saisie:true,an_avis:true,an_validation:true,an_comptable:true,an_paiement:true,an_suppression:true}}, max={email:"m@x",droits:{chantiers:true}};
const pdf=(n)=>"JVBERi0xLjQK"+"A".repeat(200)+n;
const essai=async(nom,f)=>{ try{ const r=await f(); console.log(nom,"→",typeof r==="string"?r:JSON.stringify(r).slice(0,330)); return r; }catch(e){ console.log(nom,"REFUS",e.statut,e.message); } };
await essai("conducteur lit",()=>lireAnalytique(coffre,max));
await essai("conducteur importe",()=>agirAnalytique(env,coffre,max,{action:"importer",nom:"a.pdf",pdf:pdf(1)}));
await essai("pas un pdf",()=>agirAnalytique(env,coffre,dir,{action:"importer",nom:"a.pdf",pdf:"AAAA"}));
reponseIA={lisible:true,type:"facture",fournisseur:"SAS Béton Test",numero:"FA-1",date:"2026-11-24",total_ht:1000,total_ttc:1200,lignes:[{libelle:"Béton C25",montant_ht:700,chantier:"c1aaaaaa",confiance:"sur",categorie:"Béton",indice:"Livraison Opération A"},{libelle:"Pompage",montant_ht:300,chantier:"c1aaaaaa",confiance:"sur",categorie:"Béton"}]};
const r1=await essai("1 facture sûre",()=>agirAnalytique(env,coffre,dir,{action:"importer",nom:"fa1.pdf",pdf:pdf(1)}));
await essai("même fichier",()=>agirAnalytique(env,coffre,dir,{action:"importer",nom:"fa1.pdf",pdf:pdf(1)}));
await essai("2 doublon (autre fichier, même numéro)",()=>agirAnalytique(env,coffre,dir,{action:"importer",nom:"copie.pdf",pdf:pdf(2)}));
reponseIA={lisible:true,type:"facture",fournisseur:"Loueur Test",numero:"L-9",date:"2026-11-23",total_ht:500,lignes:[{libelle:"Nacelle",montant_ht:300,chantier:"c2aaaaaa",confiance:"sur",categorie:"Location"},{libelle:"Transport",montant_ht:150,chantier:"",confiance:"incertain",categorie:"Transport"},{libelle:"Inconnu",montant_ht:40,chantier:"zzz",confiance:"sur",categorie:"Truc"}]};
const r3=await essai("3 incertaine + écart de total",()=>agirAnalytique(env,coffre,dir,{action:"importer",nom:"l9.pdf",pdf:pdf(3)}));
const id3=r3.facture.id;
await essai("valider avec écart",()=>agirAnalytique(env,coffre,dir,{action:"facture",maj:2,id:id3,valider:true,lignes:r3.facture.lignes.map(l=>({...l,chantier:"c2aaaaaa"}))}));
await essai("valider corrigée + mémoriser",()=>agirAnalytique(env,coffre,dir,{action:"facture",maj:2,id:id3,valider:true,memoriser:true,lignes:[{libelle:"Nacelle",ht:300,chantier:"c2aaaaaa",categorie:"Location"},{libelle:"Transport",ht:200,chantier:"c2aaaaaa",categorie:"Location"}]}));
console.log("règles",JSON.stringify(RG));
reponseIA={lisible:true,type:"avoir",fournisseur:"LOUEUR TEST SARL",numero:"AV-1",date:"2026-11-25",total_ht:80,lignes:[{libelle:"Avoir transport",montant_ht:80,chantier:"",confiance:"incertain",categorie:"Transport"}]};
await essai("4 avoir, règle mémorisée appliquée",()=>agirAnalytique(env,coffre,dir,{action:"importer",nom:"av1.pdf",pdf:pdf(4)}));
await essai("chantier créé",()=>agirAnalytique(env,coffre,dir,{action:"chantier",nom:"Opération C",lieu:"Ville C",adresse:"1 rue X",reference:"REF-3",alias:"OP C;Résidence C",marche:"640000",budgets:{"Béton":"100000","Truc":5}}));
await essai("fiche A",async()=>agirAnalytique(env,coffre,dir,{action:"chantier",avant:(await lireAnalytique(coffre,dir)).chantiers.find(c=>c.id==="c1aaaaaa"),id:"c1aaaaaa",nom:"Opération A",lieu:"Ville A",marche:1250000,budgets:{"Béton":2000}}));
const tout={...(await lireAnalytique(coffre,dir)),...(await lireFactures(coffre,dir))}; console.log("états",tout.factures.map(f=>f.fichier+":"+f.etat+":"+f.total_ht).join(" | "),"| chantiers",tout.chantiers.map(c=>c.nom+"/"+c.marche+"/"+JSON.stringify(c.budgets)+"/"+c.alias).join(" | "));
console.log(await analytiquePourSigma(coffre,dir));
await essai("Sigma sans droit",()=>analytiquePourSigma(coffre,max));
await essai("original",async()=>(await lireOriginal(coffre,dir,id3)).pdf.length);
await essai("historique",async()=>(await lireHistorique(coffre,dir,id3)).historique.map(h=>h.action+" ("+h.detail+")").join(" / "));

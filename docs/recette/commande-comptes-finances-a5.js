(async()=>{const stop=m=>{throw new Error('ARRÊT, rien n\'a été fait de plus : '+m)};
if(location.origin!=='https://sigma-test.sobhi-elmarouani.workers.dev')stop('cette page n\'est pas SIGMA TEST ('+location.origin+')');
const lire=async(c,o)=>{const r=await fetch(c,Object.assign({cache:'no-store'},o));return[r.status,await r.json().catch(()=>null)]};
const[u]=await lire('/urgence');if(u!==404)stop('ce n\'est pas la version ancienne du déploiement n° 8 (/urgence répond '+u+')');
const J=JSON.parse(localStorage.getItem('dashboard-maison-session')||'null');if(!J||!J.jeton)stop('aucune session : connectez-vous à SIGMA TEST');
const H={Authorization:'Bearer '+J.jeton,'Content-Type':'application/json'};
const[se,e]=await lire('/essai/etat',{headers:H});if(se!==200||!e||!e.base)stop('état illisible ('+se+')');
if(e.base.nom!=='recette-a5')stop('base en service : '+e.base.nom+' (attendue : recette-a5)');if(e.outils!=='8')stop('outils version '+e.outils+' (attendue : 8)');
const[sc,c]=await lire('/comptes',{headers:H});if(sc!==200||!c||!Array.isArray(c.comptes))stop('liste des comptes illisible ('+sc+')');if('formulaire'in c)stop('ce serveur est la version nouvelle, pas la version ancienne');
const A=[['secretaire.finances.essai@example.com','SECRETAIRE FINANCES ESSAI','secretaire'],['conducteur.finances.essai@example.com','CONDUCTEUR FINANCES ESSAI','conducteur']];
for(const[a]of A)if(c.comptes.some(x=>x.email===a))stop('le compte '+a+' existe déjà');
for(const[email,nom,profil]of A){const[s,j]=await lire('/comptes',{method:'POST',headers:H,body:JSON.stringify({email,nom,profil,actif:true,chantiers:[],droits:{finances:true}})});if(s!==200||!j||!j.ok)stop(email+' : '+(j&&j.erreur||s));console.log('créé : '+email)}
console.log('Terminé : 2 comptes fictifs « finances » créés dans la base recette-a5. Lisez maintenant l\'état et exportez la base.')})().catch(x=>console.log(x.message))

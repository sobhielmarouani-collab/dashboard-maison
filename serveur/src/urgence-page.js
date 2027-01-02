/*
 * Page de désactivation d'urgence d'un compte, servie par le serveur lui-même (GET /urgence).
 *
 * Pourquoi ici et pas dans l'interface : pendant une publication, l'interface et le serveur ne changent pas au même
 * instant, et la page de gestion des comptes peut être refusée quelques minutes. Cette page ne dépend pas de
 * l'interface : elle désactive un compte (route /urgence/desactiver) ou ferme les autres connexions de la personne connectée
 * (route /sessions/fermer), utile au propriétaire dont le compte ne se désactive pas.
 *
 * Elle ne contient aucune donnée et aucun secret : tout passe par les routes contrôlées du serveur (connexion Google
 * de la direction, liste des comptes actifs, désactivation). La session reste en mémoire de la page : fermer l'onglet
 * suffit à l'oublier côté navigateur, et le bouton « Se déconnecter » la ferme côté serveur.
 *
 * Limites, dites aussi dans docs/procedures/publication.md :
 *   - la connexion Google ne marche ici que si l'adresse du serveur figure parmi les « origines JavaScript autorisées »
 *     de l'identifiant Google (réglage fait une fois par le propriétaire dans la console Google) ;
 *   - un serveur d'une version antérieure ne connaît pas cette page : il répond « Introuvable ». Dans ce cas, c'est la
 *     page de gestion des comptes de cette version antérieure qui sert.
 */
// Ici et non dans index.js : Cloudflare refuse de démarrer un point d'entrée qui exporte un texte ou un nombre.
export const MOT_URGENCE = "DESACTIVER";
export const MINUTES_SESSION_URGENCE = 20;
const jeton = () => { const o = new Uint8Array(18); crypto.getRandomValues(o); return btoa(String.fromCharCode(...o)); };

const CORPS = `<main>
<h1>Sigmabat — Désactivation d'urgence d'un compte</h1>
<p>Cette page sert à <b>désactiver un compte</b> (ses sessions sont fermées et son accès Google est retiré aussitôt) ou à <b>fermer vos propres connexions</b> sur un appareil perdu ou volé. Elle ne modifie aucune permission, ne réactive jamais un compte et ne valide rien. Pour réactiver un compte ou régler ses permissions, utilisez « Gérer les comptes » dans Sigmabat.</p>
<section id="etape1"><h2>1. Connexion de la direction</h2><div id="google"></div><p id="msg1" role="status"></p></section>
<section id="etape2" hidden><h2>2. Compte à désactiver</h2>
<p id="qui"></p>
<label for="compte">Compte</label><select id="compte"></select>
<p id="choisi" role="status"></p>
<label for="mot">Pour confirmer, tapez le mot <b id="motattendu"></b></label><input id="mot" autocomplete="off" autocapitalize="characters" spellcheck="false">
<button id="go" type="button" disabled>Désactiver ce compte</button>
<p id="msg2" role="alert"></p>
<h2>Appareil perdu ou volé</h2>
<p>Coupe l'accès à Sigmabat sur tous les autres appareils où vous êtes connecté avec ce compte. Ce qui y était déjà affiché peut rester visible. Changez aussi le mot de passe du compte Google et déconnectez l'appareil depuis ce compte, sinon il pourrait se reconnecter.</p>
<button id="autres" type="button">Fermer mes autres connexions</button>
<p id="msg3" role="status"></p>
<button id="sortir" type="button" class="discret">Se déconnecter</button>
<p>Cette connexion se ferme d'elle-même au bout de vingt minutes.</p></section>
</main>`;

const STYLE = `*{box-sizing:border-box}body{margin:0;background:#0b1220;color:#e8eefc;font:18px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:640px;margin:0 auto;padding:20px 16px 40px}h1{font-size:24px;margin:8px 0 12px}h2{font-size:19px;margin:22px 0 10px}
label{display:block;margin:14px 0 6px;color:#b9c6e4}select,input{width:100%;padding:12px;font:inherit;border-radius:10px;border:1px solid #47557a;background:#121b30;color:inherit}
button{margin-top:16px;width:100%;padding:14px;font:inherit;font-weight:700;border:0;border-radius:10px;background:#d9482b;color:#fff}button:disabled{opacity:.45}
button.discret{background:transparent;border:1px solid #47557a;font-weight:400}#msg1,#msg2,#msg3{min-height:1.5em;font-weight:600}#choisi{font-weight:700;overflow-wrap:anywhere;margin:8px 0 0}.ok{color:#7be0a2}.ko{color:#ffb38a}`;

const SCRIPT = `(function(){
  var $=function(i){return document.getElementById(i)}, session=null, mot='', comptes=[];
  function dire(i,t,c){ var e=$(i); e.textContent=t; e.className=c||''; }
  function appel(chemin,corps,methode){ var h={}; if(corps) h['Content-Type']='application/json'; if(session) h.Authorization='Bearer '+session;
    return fetch(chemin,{method:methode||(corps?'POST':'GET'),cache:'no-store',headers:h,body:corps?JSON.stringify(corps):undefined}).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if(!r.ok) throw new Error(j.erreur||('refus '+r.status)); return j; }); }); }
  function maj(){ var e=$('compte').value, c=comptes.filter(function(x){ return x.email===e; })[0];
    /* l'adresse choisie est répétée en entier sous la liste : sur un petit écran, la liste peut la couper */
    $('choisi').textContent=c?'Compte choisi : '+c.email+(c.nom?' — '+c.nom:'')+' ('+c.profil+')'+(c.inactif?'. Déjà désactivé : seul son accès Google sera retiré.':''):'';
    $('go').disabled=!(e&&$('mot').value.trim()===mot); }
  function lister(){ return appel('/urgence/comptes').then(function(j){ mot=j.mot; comptes=j.comptes||[]; $('motattendu').textContent=mot; var s=$('compte'); s.textContent='';
      var o=document.createElement('option'); o.value=''; o.textContent=comptes.length?'Choisir un compte…':'Aucun compte à désactiver'; s.appendChild(o);
      comptes.forEach(function(c){ var x=document.createElement('option'); x.value=c.email; x.textContent=(c.nom?c.nom+' — ':'')+c.email+' ('+c.profil+(c.inactif?', déjà désactivé, accès Google gardé':'')+')'; s.appendChild(x); }); $('mot').value=''; maj(); }); }
  function entrer(j){ session=j.session; $('etape1').hidden=true; $('etape2').hidden=false; $('qui').textContent='Connecté : '+j.email;
    lister().catch(function(e){ dire('msg2','Impossible : '+e.message,'ko'); }); }
  $('compte').onchange=maj; $('mot').oninput=maj;
  $('go').onclick=function(){ var email=$('compte').value; if(!email||$('mot').value.trim()!==mot) return; $('go').disabled=true; dire('msg2','Désactivation…');
    appel('/urgence/desactiver',{email:email,confirmation:mot+' '+email}).then(function(j){ return lister().catch(function(){}).then(function(){ dire('msg2',(j.etat==='deja_inactif'?'Ce compte était déjà inactif : ses sessions sont fermées. ':'Compte désactivé, sessions fermées : ')+email+'. Aucune permission n\\'a été modifiée.'+(j.google==='retire'?' Accès Google retiré.':j.google==='non_confirme'?' Accès Google effacé de Sigmabat ; retrait chez Google non confirmé.':''),'ok'); }); },
      function(e){ dire('msg2',e instanceof TypeError?'Non confirmé : la réponse du serveur ne nous est pas parvenue. Regardez la liste, puis recommencez si besoin.':'Non fait : '+e.message,'ko'); maj(); }); };
  $('autres').onclick=function(){ $('autres').disabled=true; dire('msg3','Fermeture…');
    appel('/sessions/fermer',{}).then(function(j){ dire('msg3',j.fermees?j.fermees+(j.fermees>1?' connexions fermées.':' connexion fermée.'):'Aucune autre connexion n\\'était ouverte.','ok'); },
      function(e){ dire('msg3',e instanceof TypeError?'Non confirmé : la réponse du serveur ne nous est pas parvenue. Recommencez.':'Non fait : '+e.message,'ko'); }).then(function(){ $('autres').disabled=false; }); };
  $('sortir').onclick=function(){ appel('/deconnexion',{}).catch(function(){}).then(function(){ session=null; location.reload(); }); };
  appel('/config').then(function(c){ if(!c.client_id) throw new Error('connexion non configurée sur le serveur');
    var sc=document.createElement('script'); sc.src='https://accounts.google.com/gsi/client'; sc.async=true;
    sc.onload=function(){ window.google.accounts.id.initialize({client_id:c.client_id,auto_select:false,callback:function(r){ dire('msg1','Vérification…'); appel('/connexion',{jeton_google:r.credential,duree:'courte'}).then(function(j){ if(j.profil!=='direction'){ session=j.session; appel('/deconnexion',{}).catch(function(){}); session=null; throw new Error('cette page est réservée à la direction'); } entrer(j); }).catch(function(e){ dire('msg1','Connexion refusée : '+e.message,'ko'); }); }});
      window.google.accounts.id.renderButton($('google'),{theme:'filled_blue',size:'large',text:'signin_with',shape:'pill',locale:'fr'}); };
    sc.onerror=function(){ dire('msg1','Connexion Google indisponible.','ko'); }; document.head.appendChild(sc);
  }).catch(function(e){ dire('msg1','Impossible : '+e.message,'ko'); });
})();`;

export function pageUrgence() {
  const n = jeton();
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Sigmabat — Désactivation d'urgence</title><style nonce="${n}">${STYLE}</style></head><body>${CORPS}<script nonce="${n}">${SCRIPT}</script></body></html>`;
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      // rien d'autre que cette page, la connexion Google et les routes de ce serveur
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${n}' https://accounts.google.com/gsi/client; style-src 'nonce-${n}' 'unsafe-inline' https://accounts.google.com/gsi/style; frame-src https://accounts.google.com/gsi/; connect-src 'self' https://accounts.google.com/gsi/; img-src data: https://*.googleusercontent.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}

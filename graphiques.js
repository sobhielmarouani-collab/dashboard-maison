/*
 * Graphiques communs aux fenêtres Appels d'offres, Facturation et Analytique : où en est l'ensemble, puis mois par mois.
 * La fenêtre donne des lignes { mois: "2027-01", etat, n, c } (c en centimes, null = inconnu) ; rien n'est calculé ni lu ailleurs.
 * Couleurs vérifiées pour les daltoniens ; un nom accompagne toujours la couleur, et le tableau redit tous les chiffres.
 */
window.sigmaGraphiques = (function () {
  "use strict";
  var poses = {}, choix = {};
  var style = document.createElement("style");
  style.textContent = ":root{--gr-cours:#5b9be0;--gr-attente:#c98f10;--gr-bon:#2fa583;--gr-mauvais:#e0685a;--gr-neutre:#7d908a}html[data-theme=clair]{--gr-cours:#2f6fb3;--gr-attente:#c98500;--gr-bon:#008060;--gr-mauvais:#b4231a;--gr-neutre:#8b9893}"
    + ".gr{padding:14px 20px 16px;border-bottom:1px solid var(--trait);background:var(--feuille,var(--carte))}.gr-tete{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px}.gr-tete h2{margin:0 auto 0 0;padding:0;font-size:18px}"
    + ".gr-choix{display:flex;gap:4px;flex-wrap:wrap}.gr-choix button{min-height:34px;padding:0 11px;border:1px solid var(--trait);border-radius:6px;background:none;color:var(--texte);font:inherit;font-size:14px;cursor:pointer}.gr-choix button[aria-pressed=true]{background:var(--gr-actif,var(--action,var(--neon)));border-color:transparent;color:var(--sur-action,var(--sur-neon,#fff));font-weight:700}"
    + ".gr-corps{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:10px 36px;margin-top:10px}.gr h3{margin:0 0 6px;font-size:14px;font-weight:600;color:var(--discret)}"
    + ".gr-l{display:grid;grid-template-columns:minmax(96px,150px) minmax(40px,1fr) minmax(64px,max-content);gap:10px;align-items:center;width:100%;min-height:30px;padding:2px 4px;border:0;border-radius:4px;background:none;color:var(--texte);font:inherit;font-size:14.5px;text-align:left}button.gr-l{cursor:pointer}button.gr-l:hover{background:var(--creux)}"
    + ".gr-l>span:first-child{line-height:1.2}.gr-p{display:block;height:16px}.gr-p i{display:block;height:100%;min-width:0;border-radius:0 4px 4px 0;background:var(--c)}.gr-l b{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}"
    + ".gr-m{position:relative;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);height:150px;border-bottom:1px solid var(--bord,var(--trait))}.gr-m button{position:relative;display:flex;flex-direction:column-reverse;align-items:center;gap:2px;height:100%;padding:16px 0 0;border:0;border-radius:4px 4px 0 0;background:none;cursor:default}.gr-m button:hover,.gr-m button:focus-visible{background:var(--creux)}.gr-m .tas{display:flex;flex-direction:column-reverse;gap:2px;width:min(24px,62%)}.gr-m i{display:block;background:var(--c);min-height:2px}.gr-m i:last-child{border-radius:4px 4px 0 0}.gr-m small{font-size:12.5px;line-height:1;color:var(--texte)}"
    + ".gr-x{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);font-size:12.5px;color:var(--discret);text-align:center;padding-top:4px}.gr-b{position:absolute;z-index:4;bottom:calc(100% - 30px);left:50%;transform:translateX(-50%);display:none;width:max-content;max-width:290px;padding:9px 12px;border-radius:6px;border:1px solid var(--bord,var(--trait));background:var(--feuille,var(--carte));color:var(--texte);font-size:13.5px;line-height:1.5;text-align:left;box-shadow:0 8px 22px rgba(10,25,20,.22);pointer-events:none}.gr-m button:hover .gr-b,.gr-m button:focus-visible .gr-b{display:block}.gr-b.g{left:0;transform:none}.gr-b.d{left:auto;right:0;transform:none}"
    + ".gr-b b{display:block}.gr-b span{display:block;white-space:nowrap}.gr-c{display:inline-block;width:10px;height:10px;border-radius:2px;background:var(--c);margin-right:7px}.gr-leg{display:flex;flex-wrap:wrap;gap:3px 14px;margin-top:7px;font-size:13px;color:var(--texte)}.gr-dit{margin:10px 0 0;font-size:14px;color:var(--discret);max-width:none}.gr-dit b{color:var(--texte)}.gr table{width:100%;border-collapse:collapse;font-size:14px}.gr .defile{overflow:auto;margin-top:10px}.gr td,.gr th{padding:6px 9px;text-align:right;white-space:nowrap}.gr td:first-child,.gr th:first-child{text-align:left}"
    + ".filtres+.gr{border:1px solid var(--trait);border-radius:8px;margin:0 0 12px}@media(max-width:900px){.gr-corps{grid-template-columns:minmax(0,1fr)}}@media(forced-colors:active){.gr i{forced-color-adjust:none}}@media print{.gr-choix{display:none}}";
  document.head.appendChild(style);

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function argent(c) { return Math.round(c / 100).toLocaleString("fr-FR") + "\u00a0€"; }
  function court(c) { var e = c / 100; return e >= 1e6 ? (e / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + "\u00a0M€" : e >= 1e3 ? Math.round(e / 1e3) + "\u00a0k€" : Math.round(e) + "\u00a0€"; }
  function nomMois(m, long) { return new Date(m + "-15T12:00:00Z").toLocaleDateString("fr-FR", long ? { month: "long", year: "numeric", timeZone: "UTC" } : { month: "short", timeZone: "UTC" }).replace(".", ""); }
  function decale(m, k) { var d = new Date(m + "-15T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() + k); return d.toISOString().slice(0, 7); }

  function dessin(cle) {
    var o = poses[cle], c = choix[cle] = choix[cle] || {}, an = o.aujourdhui.slice(0, 4), moisDuJour = o.aujourdhui.slice(0, 7), annees = {};
    o.lignes.forEach(function (x) { if (x.mois) annees[x.mois.slice(0, 4)] = 1; });
    annees[an] = 1;
    var periodes = (o.glissant ? ["12"] : []).concat(Object.keys(annees).sort().reverse().slice(0, 4));
    if (periodes.indexOf(c.periode) < 0) c.periode = o.glissant ? "12" : o.lignes.some(function (x) { return String(x.mois).slice(0, 4) === an; }) ? an : periodes.filter(function (p) { return o.lignes.some(function (x) { return String(x.mois).slice(0, 4) === p; }); })[0] || an;
    if (!o.montants) c.mesure = "n"; else c.mesure = c.mesure || o.mesure || "n";
    var mois = [], i; for (i = 0; i < 12; i++) mois.push(c.periode === "12" ? decale(moisDuJour, i - 11) : c.periode + "-" + ("0" + (i + 1)).slice(-2));
    var eu = c.mesure === "c", v = function (x) { return eu ? x.c || 0 : x.n || 0; }, somme = function (l) { return l.reduce(function (t, x) { return t + v(x); }, 0); };
    var vus = o.lignes.filter(function (x) { return mois.indexOf(x.mois) >= 0; }), de = function (e, m) { return vus.filter(function (x) { return x.etat === e.cle && (!m || x.mois === m); }); };
    var ecrit = function (q) { return eu ? argent(q) : q.toLocaleString("fr-FR"); };
    var tot = o.etats.map(function (e) { return somme(de(e)); }), max = Math.max.apply(null, tot.concat(1)), col = mois.map(function (m) { return somme(vus.filter(function (x) { return x.mois === m; })); }), haut = Math.max.apply(null, col.concat(1));
    var utiles = o.etats.filter(function (e, k) { return tot[k] || !e.sinon; }), bt = function (a, k, t, on) { return '<button type="button" data-gr-' + a + '="' + k + '" aria-pressed="' + on + '">' + t + "</button>"; };
    var puce = function (e) { return '<span class="gr-c" style="--c:var(--gr-' + e.ton + ')"></span>'; };
    var h = '<div class="gr-tete"><h2>' + esc(o.titre) + '</h2><div class="gr-choix" role="group" aria-label="Période">' + periodes.map(function (p) { return bt("periode", p, p === "12" ? "12 derniers mois" : p, c.periode === p); }).join("") + "</div>"
      + (o.montants ? '<div class="gr-choix" role="group" aria-label="Mesure">' + bt("mesure", "n", "Nombre", !eu) + bt("mesure", "c", "Montant " + o.taxe, eu) + "</div>" : "") + '<div class="gr-choix">' + bt("table", "1", "Tableau", !!c.table) + "</div></div>";
    if (!vus.length) h += '<p class="gr-dit">' + esc(o.vide) + "</p>";
    else if (c.table) h += '<div class="defile"><table><thead><tr><th>Mois</th>' + utiles.map(function (e) { return "<th>" + esc(e.nom) + "</th>"; }).join("") + "<th>Total</th></tr></thead><tbody>" + mois.map(function (m, k) { return "<tr><td>" + nomMois(m, true) + "</td>" + utiles.map(function (e) { return "<td>" + ecrit(somme(de(e, m))) + "</td>"; }).join("") + "<td><b>" + ecrit(col[k]) + "</b></td></tr>"; }).join("") + "<tr><td><b>Total</b></td>" + utiles.map(function (e) { return "<td><b>" + ecrit(somme(de(e))) + "</b></td>"; }).join("") + "<td><b>" + ecrit(somme(vus)) + "</b></td></tr></tbody></table></div>";
    else h += '<div class="gr-corps"><div><h3>' + esc(o.gauche) + "</h3>" + utiles.map(function (e) { var q = somme(de(e)), b = e.vue ? "button" : "div"; return "<" + b + (e.vue ? ' type="button" ' + e.vue : "") + ' class="gr-l"><span>' + esc(e.nom) + '</span><span class="gr-p"><i style="--c:var(--gr-' + e.ton + ");width:" + (q > 0 ? Math.max(1.5, q / max * 100) : 0) + '%"></i></span><b>' + ecrit(q) + "</b></" + b + ">"; }).join("") + "</div>"
      + "<div><h3>" + esc(o.droite) + '</h3><div class="gr-m">' + mois.map(function (m, k) { var det = utiles.filter(function (e) { return de(e, m).length; });
        return '<button type="button" aria-label="' + esc(nomMois(m, true) + " : " + (det.map(function (e) { return e.nom + " " + ecrit(somme(de(e, m))); }).join(", ") || "rien")) + '"><span class="tas">' + det.map(function (e) { var q = somme(de(e, m)); return q > 0 ? '<i style="--c:var(--gr-' + e.ton + ");height:" + Math.max(2, Math.round(q / haut * 112)) + 'px"></i>' : ""; }).join("") + "</span>" + (col[k] ? "<small>" + (eu ? court(col[k]).replace("\u00a0k€", "k").replace("\u00a0M€", "M") : col[k]) + "</small>" : "")
          + '<span class="gr-b' + (k < 3 ? " g" : k > 8 ? " d" : "") + '"><b>' + nomMois(m, true) + "</b>" + (det.map(function (e) { return "<span>" + puce(e) + esc(e.nom) + " : " + ecrit(somme(de(e, m))) + "</span>"; }).join("") || "Rien ce mois-ci") + "</span></button>"; }).join("")
      + '</div><div class="gr-x" aria-hidden="true">' + mois.map(function (m) { return "<span>" + nomMois(m).slice(0, 4) + "</span>"; }).join("") + '</div><div class="gr-leg">' + utiles.map(function (e) { return "<span>" + puce(e) + esc(e.nom) + "</span>"; }).join("") + "</div></div></div>";
    var dit = o.dit ? o.dit(vus, eu) : "";
    return h + (dit ? '<p class="gr-dit">' + dit + "</p>" : "");
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-gr-periode],[data-gr-mesure],[data-gr-table]"); if (!b) return;
    var z = b.closest("[data-gr]"), cle = z.getAttribute("data-gr"), c = choix[cle], a = b.hasAttribute("data-gr-periode") ? "periode" : b.hasAttribute("data-gr-mesure") ? "mesure" : "table", v = b.getAttribute("data-gr-" + a);
    if (a === "table") c.table = !c.table; else c[a] = v;
    z.innerHTML = dessin(cle); var s = z.querySelector("[data-gr-" + a + '="' + v + '"]'); if (s) s.focus({ preventScroll: true });
  });
  return function (cle, options) { poses[cle] = options; return '<section class="gr" data-gr="' + cle + '" aria-label="' + esc(options.titre) + '">' + dessin(cle) + "</section>"; };
})();

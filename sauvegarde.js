// Format de la sauvegarde chiffrée, commun à la page sauvegarde.html et à outils/restaurer-sauvegarde.mjs.
// Une ligne d'en-tête, puis une ligne chiffrée par morceau. Le rang et la marque de fin sont authentifiés :
// un morceau retiré, déplacé ou modifié, ou un fichier coupé, est refusé.
const FORMAT = "sigma-sauvegarde-1", TOURS = 600000;
const enc = new TextEncoder(), dec = new TextDecoder("utf-8", { fatal: true });

function b64(octets) {
  let s = "";
  for (let i = 0; i < octets.length; i += 32768) s += String.fromCharCode.apply(null, octets.subarray(i, i + 32768));
  return btoa(s);
}
const de64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriver(phrase, sel, iterations, usage) {
  const brut = await crypto.subtle.importKey("raw", enc.encode(phrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sel, iterations }, brut, { name: "AES-GCM", length: 256 }, false, [usage]);
}

/* lire(parametres) interroge le serveur. Renvoie les lignes du fichier et un résumé sans contenu. */
export async function creerSauvegarde(lire, phrase, avancer = () => {}) {
  if (phrase.length < 12) throw new Error("Phrase secrète trop courte : 12 caractères au moins.");
  for (let essai = 1; ; essai++) {
    const r = await uneLecture(lire, phrase, avancer);
    if (r) return r;
    if (essai === 3) throw new Error("La base a changé pendant la lecture, trois fois de suite. Recommencez à un moment calme.");
  }
}

async function uneLecture(lire, phrase, avancer) {
  const plan = await lire({});
  const sel = crypto.getRandomValues(new Uint8Array(16)), cle = await deriver(phrase, sel, TOURS, "encrypt");
  const entete = JSON.stringify({ format: FORMAT, quand: plan.quand, derivation: { nom: "PBKDF2", hachage: "SHA-256", iterations: TOURS, sel: b64(sel) }, algorithme: "AES-256-GCM" });
  const fichier = [entete + "\n"];
  let rang = 0;
  const ajouter = async (contenu, fin = false) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const donnees = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(`${entete}|${rang++}|${fin}`) }, cle, enc.encode(JSON.stringify(contenu)));
    fichier.push(b64(iv) + "." + b64(new Uint8Array(donnees)) + "\n");
  };
  await ajouter({ plan });
  let total = 0;
  for (const t of plan.tables) {
    if (t.exclue) continue;
    let lues = 0, apres = -Number.MAX_SAFE_INTEGER;
    while (apres !== null) {
      const m = await lire({ table: t.nom, apres });
      if (m.repere !== plan.repere) return null;
      await ajouter({ table: t.nom, lignes: m.lignes });
      lues += m.lignes.length;
      apres = m.suite;
    }
    if (lues !== t.lignes) return null;
    total += lues;
    avancer(t.nom);
  }
  await ajouter({ fin: true }, true);
  return { fichier, quand: plan.quand, tables: plan.tables.length, lignes: total };
}

/* Parcourt une sauvegarde. recevoir({plan}) puis recevoir({table, lignes}). Lève une erreur si elle est altérée ou incomplète. */
export async function lireSauvegarde(texte, phrase, recevoir) {
  const lignes = texte.split("\n");
  if (lignes.pop() !== "") throw new Error("Fichier coupé.");
  const entete = lignes.shift();
  let e;
  try { e = JSON.parse(entete); } catch { /* refusé ci-dessous */ }
  if (e?.format !== FORMAT) throw new Error("Ce fichier n'est pas une sauvegarde SIGMA.");
  const cle = await deriver(phrase, de64(e.derivation.sel), e.derivation.iterations, "decrypt");
  const comptes = new Map();
  let plan;
  for (const [rang, ligne] of lignes.entries()) {
    const fin = rang === lignes.length - 1, [iv, donnees] = ligne.split(".");
    let contenu;
    try {
      contenu = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: de64(iv), additionalData: enc.encode(`${entete}|${rang}|${fin}`) }, cle, de64(donnees))));
    } catch { throw new Error(rang ? "Sauvegarde altérée ou incomplète." : "Phrase secrète incorrecte, ou fichier altéré."); }
    if (contenu.plan) plan = contenu.plan;
    if (contenu.table) comptes.set(contenu.table, (comptes.get(contenu.table) ?? 0) + contenu.lignes.length);
    if (!contenu.fin) await recevoir(contenu);
  }
  if (!plan || plan.tables.some((t) => !t.exclue && comptes.get(t.nom) !== t.lignes)) throw new Error("Sauvegarde incomplète.");
  return { quand: e.quand, tables: plan.tables.length, lignes: [...comptes.values()].reduce((a, n) => a + n, 0) };
}

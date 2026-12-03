// Ouvre une sauvegarde chiffrée de SIGMA TEST sans passer par le serveur (restauration : voir docs/procedures/recette-migration-sigma-test.md).
// Usage : SIGMA_PHRASE='…' node outils/dechiffrer-sauvegarde-essai.mjs <fichier> [--sortie <fichier en clair>]
// Sans --sortie, rien n'est écrit : le fichier est seulement contrôlé. Un fichier en clair ne doit jamais entrer dans le dépôt.
import { readFileSync, writeFileSync } from "node:fs";

const hexa = (t) => [...new Uint8Array(t)].map((o) => o.toString(16).padStart(2, "0")).join("");
const sha = async (octets) => hexa(await crypto.subtle.digest("SHA-256", octets));
const de64 = (s) => Uint8Array.from(Buffer.from(s, "base64"));

export async function ouvrir(octets, phrase) {
  const e = JSON.parse(new TextDecoder().decode(octets));
  if (e.format !== "sigma-test-export-chiffre-1") throw new Error("Ce fichier n'est pas une sauvegarde SIGMA TEST.");
  const brut = await crypto.subtle.importKey("raw", new TextEncoder().encode(phrase), "PBKDF2", false, ["deriveKey"]);
  const cle = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: de64(e.derivation.sel), iterations: e.derivation.iterations }, brut, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  let clair;
  try { clair = await crypto.subtle.decrypt({ name: "AES-GCM", iv: de64(e.iv) }, cle, de64(e.donnees)); } catch { throw new Error("Phrase secrète incorrecte, ou fichier altéré."); }
  const x = JSON.parse(new TextDecoder().decode(clair));
  const mauvaises = [];
  for (const t of x.tables) if (!t.masque && ((await sha(new TextEncoder().encode(JSON.stringify(t.donnees)))) !== t.empreinte || t.donnees.length !== t.lignes)) mauvaises.push(t.nom);
  return { x, clair, mauvaises, empreinteFichier: await sha(octets), empreinteClaire: await sha(clair) };
}

if (import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const [fichier, option, sortie] = process.argv.slice(2);
  if (!fichier || !process.env.SIGMA_PHRASE) { console.error("Usage : SIGMA_PHRASE='…' node outils/dechiffrer-sauvegarde-essai.mjs <fichier> [--sortie <fichier en clair>]"); process.exit(2); }
  try {
    const r = await ouvrir(readFileSync(fichier), process.env.SIGMA_PHRASE);
    console.log(`Base : ${r.x.base.nom} (${r.x.base.identifiant})\nDate : ${r.x.quand}\nContenu : ${r.x.tables.length} tables, ${r.x.tables.reduce((n, t) => n + t.lignes, 0)} lignes\nEmpreinte SHA-256 du fichier chiffré : ${r.empreinteFichier}\nEmpreinte SHA-256 du contenu en clair : ${r.empreinteClaire}`);
    console.log(r.mauvaises.length ? `SAUVEGARDE INCOMPLÈTE OU ALTÉRÉE : ${r.mauvaises.join(", ")}` : "Sauvegarde lisible et complète.");
    if (option === "--sortie" && sortie) { writeFileSync(sortie, Buffer.from(r.clair)); console.log(`Contenu en clair écrit dans ${sortie} — à supprimer après usage, jamais dans le dépôt.`); }
    process.exit(r.mauvaises.length ? 1 : 0);
  } catch (e) { console.error(e.message); process.exit(1); }
}

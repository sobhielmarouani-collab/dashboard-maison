/*
 * Un geste envoyé deux fois (réponse perdue, double clic) n'est enregistré qu'une fois.
 * La page donne un numéro à chaque geste (« cle ») et le garde tant qu'elle n'a pas de réponse. Le contenu est reconnu
 * AVANT toute vérification : sinon un rendez-vous déjà enregistré serait refusé pour conflit avec lui-même, et la
 * restitution qui solde une retenue, pour dépassement.
 */
async function empreinte(texte) {
  const octets = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte)));
  return Array.from(octets, (o) => o.toString(16).padStart(2, "0")).join("");
}

/*
 * geste(ecrire) : lit et vérifie avec le Coffre, mais écrit par « ecrire ». Ces écritures partent ensemble à la fin,
 * dans une seule transaction avec le numéro : tout est gardé, ou rien.
 * Une écriture qui renvoie false a trouvé une donnée changée depuis sa lecture : rien n'est gardé, et le geste reprend
 * depuis le début sur la version à jour.
 * Sans numéro (Sigma, page d'avant la mise à jour), chaque écriture part aussitôt, comme auparavant.
 */
export async function uneFois(coffre, auteur, corps, Refus, geste) {
  const { cle, confirmer_conflit, ...contenu } = corps || {};
  if (typeof cle !== "string" || !/^[a-z0-9]{12}$/.test(cle)) return geste(coffre);
  const envoi = { cle, contenu: await empreinte(JSON.stringify(contenu)) };
  const autre = () => Object.assign(new Refus("Votre premier envoi a bien été enregistré, avec un autre contenu : regardez la liste. Pour enregistrer aussi celui-ci, envoyez-le de nouveau.", 409), { code: "deja_recu" });
  const connu = async () => {
    const recu = await coffre.lireEnvoi(auteur, cle);
    if (recu !== null && recu !== envoi.contenu) throw autre();
    return recu !== null;
  };
  if (await connu()) return { deja: true };
  for (let essai = 0; essai < 8; essai++) {
    const ecritures = [];
    let resultat;
    try {
      resultat = await geste(new Proxy({}, { get: (_, methode) => (...valeurs) => { ecritures.push([methode, valeurs]); } }));
    } catch (e) {
      // le même envoi a pu s'enregistrer pendant les vérifications : le refus porterait sur son propre résultat
      if (await connu()) return { deja: true };
      throw e;
    }
    if (!ecritures.length) return resultat;
    const issue = await coffre.ecrireLot(auteur, envoi, ecritures);
    if (issue === "ecrit") return resultat;
    if (issue === "deja") return { deja: true };
    if (issue === "autre") throw autre();
  }
  throw new Refus("Trop de modifications en même temps. Rien n'a été enregistré : recommencez dans un instant.", 409);
}

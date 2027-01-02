// Garde l'image seule : la position, la date, l'appareil et les commentaires ne sont pas recopiés.
async function nettoyerJpegRapport(blob) {
  const octets = new Uint8Array(await blob.arrayBuffer());
  const vue = new DataView(octets.buffer);
  if (octets.length < 4 || vue.getUint16(0) !== 0xffd8) throw Error("La copie générée ne correspond pas à une photo.");
  const segments = [octets.subarray(0, 2)];
  for (let i = 2; i + 4 <= octets.length && octets[i] === 0xff;) {
    const type = octets[i + 1], suite = i + 2 + vue.getUint16(i + 2);
    if (type === 0xda) return new Blob([...segments, octets.subarray(i)], { type: "image/jpeg" });
    if (!(type >= 0xe0 && type <= 0xef) && type !== 0xfe) segments.push(octets.subarray(i, suite));
    i = suite;
  }
  throw Error("La copie de la photo est incomplète. Préparez-la à nouveau.");
}
// Assez nette pour lire un détail de chantier, assez légère pour partir en 4G : la qualité baisse seulement si la photo est lourde.
async function copieLegere(canvas) {
  for (const qualite of [0.8, 0.65, 0.5, 0.35]) {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", qualite));
    if (!blob?.size || blob.type !== "image/jpeg") throw Error("Impossible de préparer cette image. Choisissez une autre photo.");
    const copie = await nettoyerJpegRapport(blob);
    if (copie.size <= (qualite === 0.35 ? 590_000 : 400_000)) return copie;
  }
  throw Error("La copie est trop volumineuse. Choisissez une image plus légère.");
}

window.editerPhotosRapport = (panneau, anciennes, afficherPhotos, lirePhoto) => {
  const photos = [...anciennes];
  const canvas = panneau.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const etat = panneau.querySelector("[data-photo-etat]");
  const fichier = panneau.querySelector('input[type="file"]');
  const ajouter = panneau.querySelector("[data-photo-ajouter]");
  const sansVisage = panneau.querySelector("[data-sans-visage]");
  let ouverte = false;
  let chargement = false;
  let zones = 0;
  let debut;

  const signaler = () => panneau.dispatchEvent(new Event("input", { bubbles: true }));
  function rafraichir() {
    const apercus = panneau.querySelector("[data-photos-pretes]");
    apercus.innerHTML = afficherPhotos(photos, true);
    window.afficherCopiesPhotos(apercus, lirePhoto);
    ajouter.disabled = chargement || !ouverte || (!zones && !sansVisage.checked) || photos.length >= 3;
    canvas.hidden = !ouverte;
    panneau.querySelector("[data-photo-options]").hidden = !ouverte;
  }

  async function charger(source) {
    if (chargement) return;
    chargement = true;
    ouverte = false;
    rafraichir();
    try {
      const blob = await source();
      if (!blob || blob.size > 18_000_000) throw Error("Choisissez une image de moins de 18 Mo.");
      const image = await createImageBitmap(blob);
      try {
        const ratio = Math.min(1, 1280 / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * ratio));
        canvas.height = Math.max(1, Math.round(image.height * ratio));
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      } finally { image.close(); }
      zones = 0;
      sansVisage.checked = false;
      ouverte = true;
      etat.textContent = "Encadrez chaque visage avec la souris ou le doigt, puis vérifiez la copie.";
    } catch (e) { etat.textContent = e.message; }
    finally { chargement = false; fichier.value = ""; rafraichir(); }
  }

  function point(e) {
    const rect = canvas.getBoundingClientRect();
    return [
      Math.max(0, Math.min(canvas.width, Math.round((e.clientX - rect.left) * canvas.width / rect.width))),
      Math.max(0, Math.min(canvas.height, Math.round((e.clientY - rect.top) * canvas.height / rect.height))),
    ];
  }
  canvas.addEventListener("pointerdown", e => {
    canvas.setPointerCapture(e.pointerId);
    debut = point(e);
  });
  canvas.addEventListener("pointercancel", () => { debut = null; });
  canvas.addEventListener("pointerup", e => {
    if (!debut) return;
    const fin = point(e);
    const x = Math.min(debut[0], fin[0]), y = Math.min(debut[1], fin[1]);
    const largeur = Math.abs(fin[0] - debut[0]), hauteur = Math.abs(fin[1] - debut[1]);
    debut = null;
    if (largeur < 6 || hauteur < 6) return;
    const masque = document.createElement("canvas");
    masque.width = 3;
    masque.height = 3;
    masque.getContext("2d").drawImage(canvas, x, y, largeur, hauteur, 0, 0, 3, 3);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(masque, x, y, largeur, hauteur);
    zones++;
    etat.textContent = zones + (zones === 1 ? " zone pixelisée." : " zones pixelisées.");
    rafraichir();
  });
  fichier.addEventListener("change", () => { if (fichier.files.length) charger(() => fichier.files[0]); });
  sansVisage.addEventListener("change", rafraichir);
  panneau.querySelector("[data-photo-exemple]")?.addEventListener("click", () => charger(async () => {
    const rep = await fetch("photo-chantier-fictive.png");
    if (!rep.ok) throw Error("Image fictive indisponible.");
    return rep.blob();
  }));
  panneau.querySelector("[data-photo-annuler]").addEventListener("click", () => {
    ouverte = false;
    etat.textContent = "";
    rafraichir();
  });
  ajouter.addEventListener("click", async () => {
    if (ajouter.disabled) return;
    chargement = true;
    rafraichir();
    try {
      const legere = await copieLegere(canvas);
      const copie = await new Promise((resolve, reject) => {
        const lecteur = new FileReader();
        lecteur.onload = () => resolve(lecteur.result);
        lecteur.onerror = () => reject(Error("La copie de la photo est illisible."));
        lecteur.readAsDataURL(legere);
      });
      photos.push(copie);
      signaler();
      ouverte = false;
      etat.textContent = "Copie préparée ajoutée au rapport. Les métadonnées de la source ne sont pas copiées.";
    } catch (e) { etat.textContent = e.message; }
    finally { chargement = false; rafraichir(); }
  });

  panneau.addEventListener("click", e => {
    const index = e.target.closest("[data-photo-retirer]")?.dataset.photoRetirer;
    if (index == null) return;
    photos.splice(Number(index), 1);
    signaler();
    rafraichir();
  });
  rafraichir();
  return {
    lire: () => [...photos],
    poser: liste => { photos.splice(0, Infinity, ...liste); rafraichir(); },
    pretes: () => {
      if (ouverte || chargement) throw Error("Ajoutez la copie préparée ou annulez la photo en cours.");
      return photos;
    },
  };
};

window.afficherCopiesPhotos = (racine, lirePhoto = async photo => photo) => {
  for (const image of racine.querySelectorAll("img[data-copie-photo]")) {
    // une version repliée de l'historique ne charge ses photos qu'à son ouverture
    if (image.closest("details:not([open])")) continue;
    const reference = image.dataset.copiePhoto;
    delete image.dataset.copiePhoto;
    void lirePhoto(reference).then(copie => afficher(image, copie), () => {
      const message = document.createElement("p");
      message.setAttribute("role", "status");
      message.textContent = "Photo non chargée. Vérifiez la connexion, puis rouvrez le rapport.";
      image.replaceWith(message);
    });
  }
  function afficher(image, copie) {
    const [, type, contenu] = /^data:(image\/(?:png|jpeg));base64,(.*)$/s.exec(copie) ?? [];
    const echec = () => {
      const message = document.createElement("p");
      message.setAttribute("role", "status");
      message.textContent = "Aperçu de la photo indisponible. Retirez la pièce jointe et préparez-la à nouveau.";
      image.replaceWith(message);
    };
    if (!type) { echec(); return; }

    try {
      const octets = Uint8Array.from(atob(contenu), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([octets], { type }));
      image.addEventListener("load", () => URL.revokeObjectURL(url), { once: true });
      image.addEventListener("error", () => { URL.revokeObjectURL(url); echec(); }, { once: true });
      image.src = url;
    } catch { echec(); }
  }
};

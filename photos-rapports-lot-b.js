async function nettoyerPngRapport(blob) {
  const octets = new Uint8Array(await blob.arrayBuffer());
  const vue = new DataView(octets.buffer);
  if (octets.length < 45 || vue.getUint32(0) !== 0x89504e47 || vue.getUint32(4) !== 0x0d0a1a0a) {
    throw Error("La copie générée ne correspond pas à une image PNG.");
  }
  const morceauxImage = new Set(["IHDR", "PLTE", "tRNS", "IDAT", "IEND"]);
  const segments = [octets.subarray(0, 8)];
  let contientImage = false;
  for (let i = 8; i + 12 <= octets.length;) {
    const taille = vue.getUint32(i);
    const fin = i + taille + 12;
    const type = String.fromCharCode(...octets.subarray(i + 4, i + 8));
    if (fin > octets.length || (i === 8 && (type !== "IHDR" || taille !== 13))) break;
    if (morceauxImage.has(type)) segments.push(octets.subarray(i, fin));
    if (type === "IDAT") contientImage = true;
    if (type === "IEND" && taille === 0 && contientImage) return new Blob(segments, { type: "image/png" });
    i = fin;
  }
  throw Error("La copie PNG est incomplète. Préparez à nouveau la photo.");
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
        const ratio = Math.min(1, 1024 / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * ratio));
        canvas.height = Math.max(1, Math.round(image.height * ratio));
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
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (!blob?.size || blob.type !== "image/png") throw Error("Impossible de préparer cette image. Choisissez une autre photo.");
      const png = await nettoyerPngRapport(blob);
      if (png.size > 2_990_000) throw Error("La copie est trop volumineuse. Choisissez une image plus légère.");
      const copie = await new Promise((resolve, reject) => {
        const lecteur = new FileReader();
        lecteur.onload = () => resolve(lecteur.result);
        lecteur.onerror = () => reject(Error("La copie PNG est illisible."));
        lecteur.readAsDataURL(png);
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
    const prefixe = "data:image/png;base64,";
    const echec = () => {
      const message = document.createElement("p");
      message.setAttribute("role", "status");
      message.textContent = "Aperçu de la photo indisponible. Retirez la pièce jointe et préparez-la à nouveau.";
      image.replaceWith(message);
    };
    if (!copie.startsWith(prefixe)) { echec(); return; }

    try {
      const octets = Uint8Array.from(atob(copie.slice(prefixe.length)), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([octets], { type: "image/png" }));
      image.addEventListener("load", () => URL.revokeObjectURL(url), { once: true });
      image.addEventListener("error", () => { URL.revokeObjectURL(url); echec(); }, { once: true });
      image.src = url;
    } catch { echec(); }
  }
};

const signature = [137, 80, 78, 71, 13, 10, 26, 10];
const morceaux = new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "sRGB", "gAMA", "cHRM", "pHYs"]);

const COTE_JPEG = 1280, TAILLE_JPEG = 800_000;

/*
 * Copie JPEG faite par la page : image seule. Les endroits où un appareil écrit une position, une date, un commentaire ou une
 * vignette sont refusés, comme des octets ajoutés après la fin. Un fichier fabriqué exprès peut encore cacher des octets dans
 * l'image elle-même : ce contrôle protège d'une fuite involontaire, pas d'une personne connectée qui le voudrait.
 */
function jpegValide(o) {
  const vue = new DataView(o.buffer);
  if (o.length < 4 || vue.getUint16(0) !== 0xffd8) return false;
  let cadre = false, image = false, i = 2;
  while (i + 2 <= o.length) {
    if (o[i] !== 0xff) return false;
    const type = o[i + 1];
    if (type === 0xd9) return cadre && image && i + 2 === o.length;
    if (i + 4 > o.length) return false;
    const taille = vue.getUint16(i + 2), fin = i + 2 + taille;
    if (taille < 2 || fin > o.length) return false;
    if (type === 0xe0) {
      if (i !== 2 || taille !== 16 || String.fromCharCode(...o.subarray(i + 4, i + 9)) !== "JFIF\0" || o[i + 16] || o[i + 17]) return false;
    } else if (type === 0xc0 || type === 0xc2) {
      if (cadre || taille < 11) return false;
      const hauteur = vue.getUint16(i + 5), largeur = vue.getUint16(i + 7);
      if (!hauteur || !largeur || hauteur > COTE_JPEG || largeur > COTE_JPEG) return false;
      cadre = true;
    } else if (![0xdb, 0xc4, 0xdd, 0xda].includes(type)) return false;
    i = fin;
    if (type !== 0xda) continue;
    if (!cadre) return false;
    image = true;
    while (i + 1 < o.length && !(o[i] === 0xff && o[i + 1] !== 0 && !(o[i + 1] >= 0xd0 && o[i + 1] <= 0xd7))) i++;
  }
  return false;
}

// Les copies PNG restent admises : celles des rapports déjà commencés, et d'une page ouverte avant la mise à jour.
export function photoPrepareeValide(photo) {
  const prefixeJpeg = "data:image/jpeg;base64,";
  if (typeof photo === "string" && photo.startsWith(prefixeJpeg)) {
    if (photo.length > TAILLE_JPEG) return false;
    try { return jpegValide(Uint8Array.from(atob(photo.slice(prefixeJpeg.length)), c => c.charCodeAt(0))); } catch { return false; }
  }
  const prefixe = "data:image/png;base64,";
  if (typeof photo !== "string" || !photo.startsWith(prefixe) || photo.length > 4_000_000) return false;
  let png;
  try { png = Uint8Array.from(atob(photo.slice(prefixe.length)), c => c.charCodeAt(0)); }
  catch { return false; }
  const vue = new DataView(png.buffer);
  if (!signature.every((octet, index) => png[index] === octet)) return false;
  let image = false;
  for (let i = 8; i + 12 <= png.length;) {
    const taille = vue.getUint32(i);
    const type = String.fromCharCode(...png.subarray(i + 4, i + 8));
    const fin = i + taille + 12;
    if (fin > png.length || !morceaux.has(type)) return false;
    if (i === 8 && (type !== "IHDR" || taille !== 13 ||
        !vue.getUint32(i + 8) || vue.getUint32(i + 8) > 1024 ||
        !vue.getUint32(i + 12) || vue.getUint32(i + 12) > 1024)) return false;
    if (type === "IDAT") image = true;
    if (type === "IEND") return image && taille === 0 && fin === png.length;
    i = fin;
  }
  return false;
}

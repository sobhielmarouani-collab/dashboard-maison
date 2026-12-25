const signature = [137, 80, 78, 71, 13, 10, 26, 10];
const morceaux = new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "sRGB", "gAMA", "cHRM", "pHYs"]);

export function photoPrepareeValide(photo) {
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

import http from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const racine = fileURLToPath(new URL("../../", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg",
  ".svg": "image/svg+xml", ".mp4": "video/mp4", ".webmanifest": "application/manifest+json",
};
http.createServer(async (req, res) => {
  const csp = "default-src 'self'; connect-src 'self' http://127.0.0.1:8790 http://127.0.0.1:18790 http://127.0.0.1:28790 http://127.0.0.1:38790 http://127.0.0.1:48790 http://127.0.0.1:58790 http://127.0.0.1:59790 http://127.0.0.1:60790; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; frame-src 'none'; form-action 'self'; base-uri 'self'; worker-src 'none'";
  res.setHeader("Content-Security-Policy", csp);
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "HEAD"].includes(req.method)) { res.writeHead(405).end(); return; }
  try {
    let chemin = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    if (chemin === "/") chemin = "/apercu-local-lot-a.html";
    const fichier = resolve(racine, "." + chemin);
    const relatif = fichier.slice(racine.length).split(sep).filter(Boolean);
    const type = types[extname(fichier)];
    if (!fichier.startsWith(racine) || !type || !(relatif.length === 1 || relatif[0] === "icones")
        || relatif.some(p => p.startsWith(".")) || !(await stat(fichier)).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "Content-Type": type });
    if (req.method === "HEAD") res.end();
    else createReadStream(fichier).on("error", () => res.destroy()).pipe(res);
  } catch { res.writeHead(404).end(); }
}).listen(Number(process.env.SIGMA_LOT_B_PAGE_PORT || 8765), "127.0.0.1", function () {
  console.log(`Aperçu SIGMA local : http://127.0.0.1:${this.address().port}/`);
});

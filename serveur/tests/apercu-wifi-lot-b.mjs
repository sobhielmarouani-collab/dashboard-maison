import http from "node:http";
import { randomBytes, randomInt } from "node:crypto";

const ip = process.env.SIGMA_WIFI_IP;
if (!/^192\.168\.\d{1,3}\.\d{1,3}$/.test(ip || "")) throw Error("Adresse Wi-Fi locale requise.");
const port = Number(process.env.SIGMA_WIFI_PORT || 59764);
const code = randomBytes(12).toString("base64url");
const pin = String(randomInt(100000, 1000000));
let essais = 0;
const cookie = "sigma_recette_wifi=" + code;
const appareilsAutorises = new Set();
const csp = "default-src 'self'; connect-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; frame-src 'none'; form-action 'self'; base-uri 'self'; worker-src 'none'";
const modules = new Set(["/rapports-lot-b.js", "/pointages-lot-b.js", "/signalements-lot-b.js"]);

const serveur = http.createServer((req, res) => {
  const origine = "http://" + ip + ":" + port;
  const url = new URL(req.url, origine);
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  if (req.headers.host !== ip + ":" + port ||
      !req.socket.remoteAddress?.startsWith(ip.slice(0, ip.lastIndexOf(".") + 1))) {
    res.writeHead(403).end(); return;
  }
  const pinSaisi = req.method === "GET" && url.pathname === "/ouvrir";
  if (pinSaisi) essais++;
  if (req.method === "GET" && (url.pathname === "/acces/" + code ||
      (pinSaisi && essais <= 15 && url.searchParams.get("code") === pin))) {
    appareilsAutorises.add(req.socket.remoteAddress);
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Set-Cookie": cookie + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=2700",
    }).end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Accès SIGMA</title><p><a href="/">Ouvrir SIGMA</a></p></html>');
    return;
  }
  if (!appareilsAutorises.has(req.socket.remoteAddress) && !(req.headers.cookie || "").split(/;\s*/).includes(cookie)) {
    if (req.method === "GET" && (url.pathname === "/" || pinSaisi)) {
      const message = pinSaisi ? "<p>Code incorrect. Vérifiez les six chiffres.</p>" : "";
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(
        '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Accès SIGMA tablette</title><h1>Accès SIGMA tablette</h1>' +
        message + '<form action="/ouvrir"><label>Code de recette <input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label> <button>Continuer</button></form></html>');
      return;
    }
    res.writeHead(403).end("Lien de recette requis."); return;
  }
  if (req.headers.origin && req.headers.origin !== origine) {
    res.writeHead(403).end(); return;
  }

  const statique = url.pathname === "/" || /\.[a-z0-9]+$/i.test(url.pathname);
  const amont = http.request({
    hostname: "127.0.0.1",
    port: statique ? 59765 : 59790,
    path: url.pathname + url.search,
    method: req.method,
    headers: {
      ...(req.headers.authorization ? { Authorization: req.headers.authorization } : {}),
      ...(req.headers["content-type"] ? { "Content-Type": req.headers["content-type"] } : {}),
      ...(req.headers["content-length"] ? { "Content-Length": req.headers["content-length"] } : {}),
    },
  }, rep => {
    res.statusCode = rep.statusCode;
    if (rep.headers["content-type"]) res.setHeader("Content-Type", rep.headers["content-type"]);
    if (statique) res.setHeader("Content-Security-Policy", csp);
    if (req.method !== "GET" || rep.statusCode !== 200 || (!modules.has(url.pathname) && url.pathname !== "/")) {
      rep.pipe(res);
      return;
    }
    rep.setEncoding("utf8");
    let source = "";
    rep.on("data", data => { source += data; });
    rep.on("end", () => {
      if (url.pathname === "/") {
        source = source.replace(/localStorage\.setItem\('dashboard-maison-assistant',[^;]+\);/,
          "localStorage.setItem('dashboard-maison-assistant',location.origin);");
      } else {
        source = source.replace(/^  if \((?:!worker && \()?location\.hostname[^\n]*\n/m, "")
          .replace('const api = "http://127.0.0.1:" + portsApi[location.port];', "const api = location.origin;")
          .replace('"http://127.0.0.1:" + port + "/pointages-lot-b"', '"/pointages-lot-b"')
          .replace('"http://127.0.0.1:" + port + "/signalements-lot-b"', '"/signalements-lot-b"');
      }
      res.end(source);
    });
  });
  amont.on("error", () => { if (!res.headersSent) res.statusCode = 502; res.end("Simulateur local indisponible."); });
  req.pipe(amont);
});
serveur.listen(port, ip, () => {
  console.log("http://" + ip + ":" + port + "/ — code " + pin);
  setTimeout(() => { serveur.close(); serveur.closeAllConnections(); }, 45 * 60 * 1000).unref();
});

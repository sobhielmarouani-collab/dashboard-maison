import { register } from "node:module";
import "./enregistrer.mjs";

// Toute la suite tourne hors réseau. Certains tests remplacent fetch par leur propre fixture.
const fetchLocal = globalThis.fetch;
globalThis.fetch = async (entree, options) => {
  const url = new URL(entree instanceof Request ? entree.url : entree);
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1") {
    throw Error("Sortie réseau interdite pendant la recette candidate.");
  }
  return fetchLocal(entree, { ...options, redirect: "error" });
};
register("./crochets-candidate-ab.mjs", import.meta.url);

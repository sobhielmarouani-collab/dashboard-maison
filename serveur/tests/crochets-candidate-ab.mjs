export async function resolve(spec, ctx, next) {
  const sources = {
    "@anthropic-ai/sdk": `export default class Anthropic {
      messages = { create: async body => {
        const r = await globalThis.fetch("https://api.anthropic.com/v1/messages",
          { method: "POST", body: JSON.stringify(body) });
        if (!r.ok) throw Error("Réponse simulée HTTP " + r.status);
        return r.json();
      } };
      beta = { messages: this.messages };
    }`,
    jose: `export function createRemoteJWKSet() { throw Error("Google indisponible en recette locale."); }
      export async function jwtVerify() { throw Error("Google indisponible en recette locale."); }`,
  };
  return Object.hasOwn(sources, spec)
    ? { url: "data:text/javascript," + encodeURIComponent(sources[spec]), shortCircuit: true }
    : next(spec, ctx);
}

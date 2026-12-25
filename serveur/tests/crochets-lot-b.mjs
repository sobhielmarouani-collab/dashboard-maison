export async function resolve(spec, ctx, next) {
  const refus = "throw new Error('Service externe indisponible dans le simulateur du lot B.')";
  const source = spec === "@anthropic-ai/sdk" ? `export default class Anthropic { constructor() { ${refus} } }`
    : spec === "jose" ? `export function createRemoteJWKSet() { ${refus} } export async function jwtVerify() { ${refus} }`
    : null;
  return source === null ? next(spec, ctx)
    : { url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true };
}

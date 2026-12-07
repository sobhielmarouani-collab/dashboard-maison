import { register } from "node:module";
register("./crochets.mjs", import.meta.url, { data: { baseExigeeNeutre: process.env.SIGMA_BASE_EXIGEE_NEUTRE === "1" } });

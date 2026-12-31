/* Aditya's backend/lib/brief.ts is written to run in the browser too. This turns it into plain JavaScript for the site.
   Run after changing backend/lib: node tests/bundle.mjs */
import { createRequire } from "node:module"; import { writeFileSync } from "node:fs"; import { pathToFileURL, fileURLToPath } from "node:url";
const backend = new URL("../backend/", import.meta.url), { rolldown } = await import(pathToFileURL(createRequire(new URL("package.json", backend)).resolve("rolldown")));
const lib = (f) => JSON.stringify(fileURLToPath(new URL("lib/" + f, backend)));

export async function bundle() {
  const job = await rolldown({ input: "entry", plugins: [{ name: "entry", resolveId: (id) => (id === "entry" ? id : null), load: (id) => (id === "entry" ? `export { editItem } from ${lib("brief.ts")}; export { addMessage } from ${lib("merge.ts")}; export { SINGLE_SLOTS } from ${lib("types.ts")}; export { hasExactDate, isWebsite, namesExample } from ${lib("project.ts")};` : null) }] });
  const { output } = await job.generate({ format: "esm" }); await job.close();
  return "/* Made by tests/bundle.mjs from backend/lib. Do not edit here. */\n" + output[0].code.replace(/^\/\/#(?:end)?region.*\n/gm, "").replace(/\r\n/g, "\n");
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { writeFileSync(new URL("../site/js/brief.js", import.meta.url), await bundle()); console.log("site/js/brief.js written"); }

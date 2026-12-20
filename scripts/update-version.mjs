// Stamp every local CSS/JS/favicon reference in index.html with one content hash.
// Run `npm run version` after changing styles.css, supabase.js, app.js, or favicon.svg.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const assets = ["styles.css", "supabase.js", "app.js", "favicon.svg"];
const hash = createHash("sha256");
for (const asset of assets) hash.update(readFileSync(resolve(root, asset)));
const version = hash.digest("hex").slice(0, 10);

const indexPath = resolve(root, "index.html");
const html = readFileSync(indexPath, "utf8");
const updated = html.replace(
  /((?:href|src)="(?:styles\.css|supabase\.js|app\.js|favicon\.svg))\?v=[^"]*"/g,
  `$1?v=${version}"`,
);
if (!updated.includes(`?v=${version}"`)) {
  throw new Error("No versioned local asset references were found in index.html");
}
writeFileSync(indexPath, updated);
console.log(`Asset version ${version} applied to index.html`);

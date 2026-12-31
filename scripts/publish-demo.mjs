import { cpSync, mkdirSync, rmSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "client/admin/dist");
const docs = join(root, "docs");

if (!existsSync(join(dist, "index.html"))) {
  throw new Error("Missing client/admin/dist/index.html. Run the frontend npm build first.");
}

rmSync(docs, { recursive: true, force: true });
mkdirSync(docs, { recursive: true });
cpSync(dist, docs, { recursive: true });
copyFileSync(join(docs, "index.html"), join(docs, "404.html"));
writeFileSync(join(docs, ".nojekyll"), "");

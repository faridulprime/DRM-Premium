/* Deploy exclusion (gallery site-big-errors-10, 10B, 2027-01-01).
   Cloudflare Pages has no ignore file for Git deploys, so the build
   copies only public files into dist/ and Pages serves dist/.
   Dashboard (project drm-premium) must be set together:
     Build command:          node scripts/build-pages.mjs
     Build output directory: dist
   functions/ stays at the repo root (Pages compiles it from there,
   it is never copied into dist/). Middleware also 404s internal
   paths as a second layer. Rollback: clear the build command and
   set the output directory back to the repo root. */
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "dist");

/* Never public: internal folders and doc/schema files anywhere. */
const EXCLUDE_DIRS = new Set(["migrations", "docs", "telegram-bot", "functions", "scripts", ".github", ".git", "dist", "node_modules"]);
const EXCLUDE_FILES = new Set([".gitignore", ".DS_Store", "Thumbs.db"]);
const EXCLUDE_EXT = /\.(md|sql)$/i;

function excluded(src) {
  const rel = relative(root, src);
  if (!rel) return false;
  const parts = rel.split(sep);
  if (parts.some((part) => EXCLUDE_DIRS.has(part))) return true;
  const name = parts[parts.length - 1];
  return EXCLUDE_FILES.has(name) || EXCLUDE_EXT.test(name);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(root)) {
  const src = join(root, entry);
  if (!excluded(src)) cpSync(src, join(out, entry), { recursive: true, filter: (s) => !excluded(s) });
}

/* Fail loud: the public site must be complete, internals absent. */
const mustExist = ["homepage/homepage.html", "_headers", "sw.js", "robots.txt", "ads.txt", "shared/site-shell.js", "ad-gateway/go.html", "legal/privacy.html"];
const mustNotExist = ["migrations", "docs", "telegram-bot", "functions", "scripts", ".github", "README.md"];
for (const p of mustExist) {
  if (!existsSync(join(out, p)) || statSync(join(out, p)).size === 0) throw new Error("build-pages: missing/empty public file dist/" + p);
}
for (const p of mustNotExist) {
  if (existsSync(join(out, p))) throw new Error("build-pages: internal path leaked into dist/" + p);
}
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
}
const files = walk(out);
const leaked = files.filter((f) => EXCLUDE_EXT.test(f));
if (leaked.length) throw new Error("build-pages: doc/schema files leaked: " + leaked.join(", "));
console.log("build-pages: dist/ ready,", files.length, "public files, internal paths excluded");

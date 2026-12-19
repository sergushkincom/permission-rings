import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// Fail a pull request if a visit would leave the static, cost-safe setup:
// middleware or proxy, a route rendered on demand, or image optimization
// that needs a server.
const root = process.cwd();
const errors = [];

const skipDirs = new Set([
  ".git",
  ".next",
  "node_modules",
  "out",
  "playwright-report",
  "test-results",
  "blob-report",
]);

const middlewareNames = ["middleware", "proxy"];
const middlewareExts = [".ts", ".tsx", ".js", ".jsx", ".mjs"];
for (const dir of ["", "src", "app"]) {
  for (const name of middlewareNames) {
    for (const ext of middlewareExts) {
      const file = join(root, dir, `${name}${ext}`);
      if (existsSync(file)) {
        errors.push(`${relative(root, file)} runs on every visit. Remove it.`);
      }
    }
  }
}

function walk(dir, files = []) {
  if (!existsSync(dir)) return files;
  for (const name of readdirSync(dir)) {
    if (skipDirs.has(name)) continue;
    const full = join(dir, name);
    const info = statSync(full);
    if (info.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

const sourceFiles = walk(root).filter((file) => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(file));
const forceDynamic = /(?:export\s+const\s+dynamic\s*=\s*['"]force-dynamic['"]|dynamic\s*=\s*['"]force-dynamic['"])/;
const ogRoute = /(?:^|\/)(opengraph-image|twitter-image)\.(js|jsx|ts|tsx)$/;

for (const file of sourceFiles) {
  const rel = relative(root, file);
  if (ogRoute.test(rel.replaceAll("\\", "/"))) {
    errors.push(`${rel} generates a share image on the server. Put a static PNG or WebP in public/ instead.`);
  }
  if (rel.startsWith("scripts/") || rel.startsWith(".github/")) continue;
  const text = readFileSync(file, "utf8");
  if (forceDynamic.test(text)) {
    errors.push(`${rel} sets force-dynamic, which renders on the server.`);
  }
}

const configFile = ["next.config.ts", "next.config.mjs", "next.config.js"].find((file) => existsSync(join(root, file)));
if (!configFile) {
  errors.push("Missing next.config. The site has to stay a static export.");
} else {
  const config = readFileSync(join(root, configFile), "utf8");
  if (!/output:\s*["']export["']/.test(config)) {
    errors.push(`${configFile} must keep output: "export".`);
  }
  if (!/unoptimized:\s*true/.test(config)) {
    errors.push(`${configFile} must set images.unoptimized to true. Image optimization needs a server.`);
  }
}

if (errors.length > 0) {
  console.error("Cost guard failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log("Cost guard passed. No middleware, proxy, force-dynamic SSR, or image optimization.");

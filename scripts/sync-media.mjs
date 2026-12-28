// Uploads media/projects to Cloudflare R2 (bucket portfolio-storage, keys "projects/<id>/...").
// Stills and covers are uploaded as resized webp variants (<name>.w640.webp, .w1280.webp, .w2048.webp);
// videos and gifs as they are. Uses your `npx wrangler login` session, no keys needed.
// Then lists them in data/media.json, the only thing the site build reads: commit that file, not the media.
//
//   node scripts/sync-media.mjs            upload everything
//   node scripts/sync-media.mjs Henosis    only the folders whose name contains "Henosis"
//
// shortcut: re-uploads every file of the selected folders each run (~1300 objects for all),
// skip the ones whose hash is already in data/media.json if it ever gets slow or costly. URLs carry
// ?v=<content hash> (utils/media.ts), so a replaced file gets a new URL and the long immutable cache below is safe.
import { readdirSync, mkdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { imageSize } from "image-size";
import sharp from "sharp";

export const WIDTHS = [640, 1280, 2048];
const SRC = "media/projects";
const OUT = ".media-cache";
const LIST = "data/media.json";
const filter = process.argv[2] ?? "";
const resized = /\.(jpe?g|png|webp)$/i;
const asIs = /\.(mp4|webm|mov|gif)$/i;

const files = readdirSync(SRC, { recursive: true })
  .map((f) => String(f).replaceAll("\\", "/"))
  .filter((f) => f.includes(filter) && statSync(join(SRC, f)).isFile())
  // only covers and gallery stills are served; skip scripts and unused folders
  .filter((f) => /^[^/]+\/(cover\.|preview\.|images\/[^/]+$|[^/]+\.(mp4|webm|mov)$)/.test(f));

const list = [];
for (const f of files) {
  const key = `projects/${f}`;
  if (asIs.test(f)) list.push({ key, file: join(SRC, f) });
  else if (resized.test(f)) {
    for (const w of WIDTHS) {
      const variantKey = key.replace(/\.\w+$/, `.w${w}.webp`);
      const out = join(OUT, variantKey);
      mkdirSync(dirname(out), { recursive: true });
      // rotate() applies the EXIF orientation, so the variants are upright without metadata
      await sharp(join(SRC, f)).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 }).toFile(out);
      list.push({ key: variantKey, file: out });
    }
  }
}
console.log(`${files.length} files -> ${list.length} objects`);

const types = { ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".gif": "image/gif", ".webp": "image/webp" };
// one bulk upload per content type
for (const [ext, type] of Object.entries(types)) {
  const group = list.filter((o) => extname(o.key).toLowerCase() === ext);
  if (!group.length) continue;
  const listFile = join(OUT, `upload${ext.replace(".", "-")}.json`);
  writeFileSync(listFile, JSON.stringify(group));
  execSync(
    `npx wrangler r2 bulk put portfolio-storage --remote --filename "${listFile}" --content-type ${type} --cache-control "public, max-age=31536000, immutable"`,
    { stdio: "inherit" },
  );
}

// Only now that the uploads worked: { "/projects/<id>/<file>": { v: content hash, size: [width, height] } }.
// Folders outside the filter keep their entries; inside it, files deleted from disk drop out.
const old = Object.entries(JSON.parse(readFileSync(LIST, "utf8"))).filter(([path]) => !path.slice("/projects/".length).includes(filter));
const added = files
  .filter((f) => asIs.test(f) || resized.test(f))
  .map((f) => {
    const data = readFileSync(join(SRC, f));
    const entry = { v: createHash("md5").update(data).digest("hex").slice(0, 8) };
    if (/\.(jpe?g|png|webp|gif)$/i.test(f)) {
      const { width, height, orientation = 1 } = imageSize(data);
      // EXIF orientations 5-8 are rotated 90°: the browser shows them with swapped sides
      entry.size = orientation >= 5 ? [height, width] : [width, height];
    }
    return [`/projects/${f}`, entry];
  });
const lines = [...old, ...added].sort(([a], [b]) => (a < b ? -1 : 1)).map((e) => `  ${JSON.stringify(e[0])}: ${JSON.stringify(e[1])}`);
writeFileSync(LIST, `{\n${lines.join(",\n")}\n}\n`);
console.log(`${LIST}: ${lines.length} files listed`);

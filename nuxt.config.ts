import tailwindcss from "@tailwindcss/vite";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { imageSize } from "image-size";

// File list of media/projects (served from R2, see scripts/sync-media.mjs), injected at build time
// as "/projects/<id>/..." paths. The folder is not in /public, so Vercel doesn't deploy the files.
// shortcut: scanned once at startup, so restart `nuxt dev` after adding media files.
const mediaFiles = readdirSync("media/projects", { recursive: true })
  .map((f) => `/projects/${String(f).replaceAll("\\", "/")}`)
  .sort();

// [width, height] of every gallery image and cover, for the justified grids.
const imageSizes = Object.fromEntries(
  mediaFiles
    .filter((f) => /^\/projects\/[^/]+\/(images\/[^/]+|cover)\.(jpe?g|png|webp|gif)$/i.test(f))
    .map((f) => {
      const { width = 3, height = 2, orientation = 1 } = imageSize(readFileSync(`media${f}`));
      // EXIF orientations 5-8 are rotated 90°: the browser shows them with swapped sides
      return [f, orientation >= 5 ? [height, width] : [width, height]];
    }),
);

// Content hash of every media file, appended as ?v= so a replaced file on R2 bypasses browser caches.
const mediaVersions = Object.fromEntries(
  mediaFiles
    .filter((f) => statSync(`media${f}`).isFile())
    .map((f) => [f, createHash("md5").update(readFileSync(`media${f}`)).digest("hex").slice(0, 8)]),
);

export default defineNuxtConfig({
  compatibilityDate: "2026-04-30",
  devtools: { enabled: true },
  experimental: {
    appManifest: false
  },
  vite: {
    plugins: [
      tailwindcss()
    ],
    define: {
      __MEDIA_FILES__: JSON.stringify(mediaFiles),
      __IMAGE_SIZES__: JSON.stringify(imageSizes),
      __MEDIA_VERSIONS__: JSON.stringify(mediaVersions),
    },
  },
  css: ["~/assets/css/main.css"],
  app: {
    pageTransition: { name: "page", mode: "out-in" },
    head: {
      htmlAttrs: { lang: "en" },
      title: "Directed by Giuseppe Caruso",
      meta: [
        { charset: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { name: "description", content: "Director & Filmmaker Portfolio" },
        { name: "theme-color", content: "#000000" },
      ],
      link: [
        { rel: "icon", type: "image/png", href: "/favicon.png" },
      ],
    },
  },
});

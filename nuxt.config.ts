import tailwindcss from "@tailwindcss/vite";
import { readdirSync, readFileSync } from "node:fs";
import { imageSize } from "image-size";

// File list of public/projects, injected at build time. import.meta.glob on /public
// made Vite copy every image/video into _nuxt, doubling the deploy size.
// shortcut: scanned once at startup, so restart `nuxt dev` after adding media files.
const mediaFiles = readdirSync("public/projects", { recursive: true })
  .map((f) => `/projects/${String(f).replaceAll("\\", "/")}`)
  .sort();

// [width, height] of every gallery image and cover, for the justified grids.
const imageSizes = Object.fromEntries(
  mediaFiles
    .filter((f) => /^\/projects\/[^/]+\/(images\/[^/]+|cover)\.(jpe?g|png|webp|gif)$/i.test(f))
    .map((f) => {
      const { width = 3, height = 2, orientation = 1 } = imageSize(readFileSync(`public${f}`));
      // EXIF orientations 5-8 are rotated 90°: the browser shows them with swapped sides
      return [f, orientation >= 5 ? [height, width] : [width, height]];
    }),
);

export default defineNuxtConfig({
  compatibilityDate: "2026-04-30",
  devtools: { enabled: true },
  experimental: {
    appManifest: false
  },
  modules: ["@nuxt/image"],
  vite: {
    plugins: [
      tailwindcss()
    ],
    define: {
      __MEDIA_FILES__: JSON.stringify(mediaFiles),
      __IMAGE_SIZES__: JSON.stringify(imageSizes),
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
  image: {
    quality: 85,
    format: ["webp", "jpg"],
  },
});

import media from "~/data/media.json";

/**
 * Where large videos live. Change this one line to switch hosting provider.
 * In project.json, write only the file name (e.g. "videoUrl": "Pasta_4k.mp4").
 */
export const MEDIA_BASE = "https://pub-977914d792d946c3828817605b4a0812.r2.dev";

/**
 * Resolves a media reference into a usable URL:
 * - "/projects/..." (file in media/projects, uploaded by scripts/sync-media.mjs) → MEDIA_BASE + path
 * - "/other.webp" (file in /public) or "https://..." (full URL) → unchanged
 * - "file.mp4" or "folder/file.mp4" (bare key) → MEDIA_BASE + key
 */
const version = (path: string) => {
  const v = (media as Record<string, { v: string }>)[path]?.v;
  return v ? `?v=${v}` : "";
};
// Folder names may hold spaces and commas, which would also split a srcset list.
const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

export const resolveMediaUrl = (urlOrKey: string | undefined): string => {
  if (!urlOrKey) return "";
  if (urlOrKey.startsWith("/projects/")) return `${MEDIA_BASE}${encodePath(urlOrKey)}${version(urlOrKey)}`;
  if (urlOrKey.startsWith("/") || urlOrKey.includes("://")) return urlOrKey;
  return `${MEDIA_BASE}/${urlOrKey}`;
};

// Widths of the webp variants made by scripts/sync-media.mjs (keep the two lists equal).
const WIDTHS = [640, 1280, 2048];
const resizable = (src: string) => src.startsWith("/projects/") && /\.(jpe?g|png|webp)$/i.test(src);

/** URL of a still/cover at about `width` px (the R2 variant), or the plain URL for anything else. */
export const imageSrc = (src: string, width = 1280): string =>
  resizable(src) ? `${MEDIA_BASE}${encodePath(src.replace(/\.\w+$/, `.w${width}.webp`))}${version(src)}` : resolveMediaUrl(src);

/** srcset with every variant, so the browser picks the size it needs. */
export const imageSrcset = (src: string): string | undefined =>
  resizable(src) ? WIDTHS.map((w) => `${imageSrc(src, w)} ${w}w`).join(", ") : undefined;

// Cover videos load only on hover (preload="none"), so the archive doesn't download every clip up front.
export const playHoverVideo = (e: MouseEvent) =>
  (e.currentTarget as HTMLElement).querySelector("video")?.play().catch(() => {});
export const pauseHoverVideo = (e: MouseEvent) =>
  (e.currentTarget as HTMLElement).querySelector("video")?.pause();

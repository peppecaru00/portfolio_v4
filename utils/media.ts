/**
 * Where large videos live. Change this one line to switch hosting provider.
 * In project.json, write only the file name (e.g. "videoUrl": "Pasta_4k.mp4").
 */
export const MEDIA_BASE = "https://pub-977914d792d946c3828817605b4a0812.r2.dev";

/**
 * Resolves a media reference into a usable URL:
 * - "/projects/..." (local file in /public) → unchanged
 * - "https://..." (full URL) → unchanged
 * - "file.mp4" or "folder/file.mp4" (bare key) → MEDIA_BASE + key
 */
export const resolveMediaUrl = (urlOrKey: string | undefined): string => {
  if (!urlOrKey) return "";
  if (urlOrKey.startsWith("/") || urlOrKey.includes("://")) return urlOrKey;
  return `${MEDIA_BASE}/${urlOrKey}`;
};

// Cover videos load only on hover (preload="none"), so the archive doesn't download every clip up front.
export const playHoverVideo = (e: MouseEvent) =>
  (e.currentTarget as HTMLElement).querySelector("video")?.play().catch(() => {});
export const pauseHoverVideo = (e: MouseEvent) =>
  (e.currentTarget as HTMLElement).querySelector("video")?.pause();

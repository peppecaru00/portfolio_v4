import media from "~/data/media.json";
import { resolveMediaUrl } from "~/utils/media";

export interface Project {
  id: string;
  title: string;
  category: string;
  year: string;
  /** "2026-12-22", or just the year when project.json has no date; newest first in every list. */
  date: string;
  image: string;
  /** Width / height of the cover image. */
  coverRatio: number;
  videoUrl?: string;
  /** All videos of the project; videoUrl is the first one. */
  videos: string[];
  photos?: string[];
  photosUrl?: string | string[];
  aspectRatio?: string;
  description?: string;
  metaData?: Record<string, any>;
  coverVideo?: string;
  /** 1080p hover clip for high-DPI screens. */
  coverVideoHd?: string;
  type: "video" | "photo";
  gallery: string[];
}

// Every file of media/projects that is on Cloudflare, written by scripts/sync-media.mjs.
const mediaFiles = Object.keys(media);

/** Width / height of a gallery image (remote images, unknown at build time, default to 3:2). */
export const imageRatio = (src: string): number => {
  const [w = 3, h = 2] = (media as Record<string, { size?: number[] }>)[src]?.size ?? [];
  return w / h;
};

const projectFiles = import.meta.glob("/public/projects/*/project.json", {
  eager: true,
  import: "default",
});
const videoExt = /\.(mp4|webm|mov)$/i;
const imageExt = /\.(jpe?g|png|webp|gif)$/i;

export const projects: Project[] = Object.entries(projectFiles).map(
  ([path, meta]: [string, any]) => {
    const normalizedPath = path.replace(/\\/g, "/");
    const parts = normalizedPath.split("/");
    const id = parts[parts.length - 2];

    // Extract specific properties and keep the rest in metaData
    const {
      title,
      category,
      year,
      date,
      videoUrl,
      photosUrl,
      photosUrls,
      photos,
      coverUrl,
      coverImage,
      aspectRatio,
      description,
      coverVideo,
      ...rest
    } = meta;

    const projectPathPrefix = `/projects/${id}/`;
    const assets = mediaFiles.filter((f) => f.startsWith(projectPathPrefix));

    let resolvedImage = "";
    // videoUrl may be a single file or a list of files
    const videoList: string[] = Array.isArray(videoUrl) ? videoUrl : videoUrl ? [videoUrl] : [];
    let resolvedVideo = videoList[0];
    let coverVideoUrl = coverVideo || "";

    // 1. Resolve Image and Cover Video from assets
    for (const file of assets) {
      if (file.toLowerCase().includes("cover.")) {
        if (videoExt.test(file)) coverVideoUrl = file;
        else if (imageExt.test(file)) resolvedImage = file;
      }
    }

    // Small hover clip for the archive cards; falls back to cover.mp4.
    const previewFile = assets.find((f) => f.endsWith("/preview.mp4"));
    const previewHdFile = assets.find((f) => f.endsWith("/preview_hd.mp4"));

    // 2. Resolve Main Video
    const mainVideoFile = assets.find(
      (f) => videoExt.test(f) && !f.includes("/cover.") && f !== previewFile && f !== previewHdFile,
    );

    // If project.json didn't provide a videoUrl, try to find the best match
    if (!resolvedVideo) {
      if (mainVideoFile) {
        resolvedVideo = mainVideoFile;
      } else if (coverVideoUrl) {
        resolvedVideo = coverVideoUrl;
      }
    }

    // 3. Resolve Photos from remote URLs
    let resolvedPhotos: string[] = [];
    const rawPhotosList = photosUrl || photosUrls;

    if (Array.isArray(rawPhotosList)) {
      resolvedPhotos = rawPhotosList.map((url: string) => resolveMediaUrl(url));
    } else if (typeof rawPhotosList === "string" && rawPhotosList.trim()) {
      const trimmedUrl = rawPhotosList.trim();
      if (Array.isArray(photos) && photos.length > 0) {
        const baseUrl = trimmedUrl.endsWith("/") ? trimmedUrl : `${trimmedUrl}/`;
        resolvedPhotos = photos.map((filename: string) => resolveMediaUrl(`${baseUrl}${filename}`));
      } else {
        resolvedPhotos = [resolveMediaUrl(trimmedUrl)];
      }
    } else if (Array.isArray(photos) && photos.length > 0) {
      resolvedPhotos = photos.map((p: string) => resolveMediaUrl(p));
    }

    // Fallback for cover image if no local cover file was found
    if (!resolvedImage) {
      if (coverUrl || coverImage) {
        resolvedImage = resolveMediaUrl(coverUrl || coverImage);
      } else if (resolvedPhotos.length > 0) {
        resolvedImage = resolvedPhotos[0];
      }
    }

    // Determine type: if any video files are present (resolvedVideo/coverVideoUrl) or video fields in meta
    const hasVideo = !!(resolvedVideo || coverVideoUrl || rest.youtubeUrl || rest.vimeoUrl || videoUrl);
    const projectType = hasVideo ? "video" : "photo";

    return {
      id,
      title: title || id,
      category: category || "",
      year: year || (date ? date.split("-")[0] : "") || "",
      date: date || year || "",
      image: resolvedImage,
      coverRatio: imageRatio(resolvedImage),
      videoUrl: resolveMediaUrl(resolvedVideo),
      videos: videoList.length > 1 ? videoList.map(resolveMediaUrl) : resolvedVideo ? [resolveMediaUrl(resolvedVideo)] : [],
      photos: resolvedPhotos,
      photosUrl: rawPhotosList,
      aspectRatio: aspectRatio,
      description: description,
      metaData: rest,
      coverVideo: resolveMediaUrl(previewFile || coverVideoUrl),
      coverVideoHd: resolveMediaUrl(previewHdFile),
      type: projectType,
      gallery: resolvedPhotos.length
        ? resolvedPhotos
        : assets.filter((f) => f.startsWith(`${projectPathPrefix}images/`) && imageExt.test(f)),
    };
  },
).sort((a, b) => b.date.localeCompare(a.date));

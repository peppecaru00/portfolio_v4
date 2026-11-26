<template>
  <div v-if="project">
    <!-- Hero (video projects only; photo projects open straight on info + gallery) -->
    <section v-if="project.type === 'video'" id="hero-section" class="relative w-full overflow-hidden min-h-svh group bg-black flex items-center justify-center">
      <figure 
        class="relative w-full overflow-hidden"
        :style="{ 
          aspectRatio: videoRatio,
          maxWidth: `calc(100svh * ${videoRatio})`
        }"
        @mousemove="triggerControls"
        @touchstart="triggerControls"
        @mouseleave="onMouseLeaveFigure"
      >

        <video
          v-if="project.videoUrl"
          ref="videoRef"
          class="absolute w-full h-full object-contain top-0 left-0 z-10 transition-opacity duration-300 opacity-100"
          :class="{ 'opacity-0': !isPlaying && !currentTime && !switching }"
          playsinline
          preload="none"
          :poster="switching ? undefined : posterUrl"
          :src="currentVideo"
          @timeupdate="onTimeUpdate"
          @loadedmetadata="onLoadedMetadata"
          @play="onPlay"
          @pause="onPause"
          @click="togglePlay"
        ></video>

        <!-- Placeholder Image (Poster fallback for better control) -->
        <img
          v-if="effectiveImage && !isPlaying && currentTime === 0 && !switching"
          :src="posterUrl"
          fetchpriority="high"
          class="absolute w-full h-full object-contain top-0 left-0 z-0"
          alt="Video Poster"
        />

        <!-- Center Play Button -->
        <button
          v-if="project.videoUrl && !isPlaying && !switching"
          @click="togglePlay"
          aria-label="Play video"
          class="absolute inset-0 m-auto w-24 h-24 flex items-center justify-center z-30 text-white opacity-70 hover:opacity-100 transition-opacity cursor-pointer mix-blend-difference"
        >
          <svg class="w-16 h-16 ml-2" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
        </button>

        <!-- Bottom Controls -->
        <div 
          v-if="project.videoUrl" 
          class="absolute bottom-0 inset-x-0 h-28 md:h-24 bg-gradient-to-t from-black/80 to-transparent z-30 flex items-end pb-4 px-4 md:pb-8 md:px-8 transition-opacity duration-300"
          :class="showControls ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'"
          @click.stop
          @touchstart.stop="cancelControlsTimeout"
          @mouseenter="cancelControlsTimeout"
          @mouseleave="triggerControls"
        >
          <div class="flex flex-wrap md:flex-nowrap items-center w-full gap-y-3 md:gap-4 text-xs font-mono text-white/90">
            <!-- Left-aligned controls (Play/Pause, Time) -->
            <div class="flex items-center gap-4 order-2 md:order-1">
              <!-- Play/Pause -->
              <button @click="togglePlay" class="hover:text-white uppercase tracking-widest flex items-center min-w-[80px] gap-1">
                <svg v-if="isPlaying" class="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
                <svg v-else class="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                <span>{{ isPlaying ? 'Pause' : 'Play' }}</span>
              </button>
              
              <!-- Time -->
              <div class="tracking-widest whitespace-nowrap">
                {{ formatTime(currentTime) }} / {{ formatTime(duration) }}
              </div>
            </div>

            <!-- Seekbar (Full width on mobile, inline flex-1 on desktop) -->
            <div class="w-full md:flex-1 order-1 md:order-2 mx-0 md:mx-4 flex items-center relative h-4 md:h-1.5">
              <!-- Background Bar -->
              <div class="absolute inset-x-0 h-[1.5px] bg-white/20 rounded-full"></div>
              <!-- Progress Bar -->
              <div 
                class="absolute left-0 h-[1.5px] bg-white rounded-full pointer-events-none" 
                :style="{ width: `${(currentTime / (duration || 1)) * 100}%` }"
              ></div>
              <!-- Invisible Range for Interaction -->
              <input
                type="range"
                min="0"
                :max="duration || 100"
                :value="currentTime"
                @input="seek"
                aria-label="Seek"
                class="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
              />
            </div>

            <!-- Right-aligned controls (Mute, Fullscreen) -->
            <div class="flex items-center gap-4 ml-auto order-3 md:order-3">
              <!-- Mute/Unmute -->
              <button @click="toggleMute" :aria-label="isMuted ? 'Unmute' : 'Mute'" class="hover:text-white min-w-[24px] flex justify-center">
                <svg v-if="isMuted" class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"></path></svg>
                <svg v-else class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"></path></svg>
              </button>

              <!-- Fullscreen -->
              <button @click="toggleFullscreen" aria-label="Fullscreen" class="hover:text-white ml-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"></path></svg>
              </button>
            </div>
          </div>
        </div>
      </figure>
    </section>

    <!-- Video switcher (projects with more than one video) -->
    <nav v-if="project.videos.length > 1" class="container flex flex-wrap justify-center gap-2.5 pt-6" aria-label="Project videos">
      <button
        v-for="(_, i) in project.videos"
        :key="i"
        class="button"
        :class="{ active: activeVideo === i }"
        :aria-pressed="activeVideo === i"
        @click="selectVideo(i)"
      >
        Video {{ i + 1 }}
      </button>
    </nav>

    <!-- Info section -->
    <section
      class="container grid grid-cols-1 md:grid-cols-2 gap-2.5 py-6"
      :class="project.type === 'photo' && 'pt-28 md:pt-40'"
    >
      <div class="flex flex-col pb-6 md:pb-0 gap-y-8 w-full md:w-10/12">
        <h1 class="text-xl uppercase text-balance">{{ project.title }}</h1>
        <ul class="flex flex-col text-lg gap-y-4">
          <li v-if="project.metaData?.client">
            <div class="text-sm uppercase text-primary-dark">Client</div>
            <div>{{ project.metaData.client }}</div>
          </li>
          <li v-if="project.category">
            <div class="text-sm uppercase text-primary-dark">Category</div>
            <div>{{ project.category }}</div>
          </li>
          <li v-if="project.metaData?.location">
            <div class="text-sm uppercase text-primary-dark">Location</div>
            <div>{{ project.metaData.location }}</div>
          </li>
          <!-- short lists live here, so the right column only holds the longer texts -->
          <template v-for="key in ['services', 'toolsUsed']" :key="key">
            <li v-if="project.metaData?.[key]">
              <div class="text-sm uppercase text-primary-dark">{{ formatKey(key) }}</div>
              <div>{{ [].concat(project.metaData[key]).join(", ") }}</div>
            </li>
          </template>
        </ul>
      </div>

      <article class="flex flex-col gap-y-10">
        <div class="content flex flex-col gap-y-[1em] whitespace-pre-line text-lg">
          <p v-if="project.description">{{ project.description }}</p>
        </div>

        <div v-if="Object.keys(filteredMetaData).length" class="grid grid-cols-1 md:grid-cols-2 gap-x-2.5 gap-y-5">
          <div v-for="(value, key) in filteredMetaData" :key="key">
            <div class="text-sm uppercase text-primary-dark">
              {{ formatKey(String(key)) }}
            </div>
            <div class="text-lg break-words">
              <span v-if="Array.isArray(value)">{{ value.join(", ") }}</span>
              <span v-else>{{ value }}</span>
            </div>
          </div>
        </div>
      </article>
    </section>

    <!-- Gallery: justified rows of up to 4 photos (one column on mobile).
         Photos grow in proportion to their aspect ratio, so each row fills the width at one shared height. -->
    <section
      v-if="galleryImages.length"
      class="container flex flex-col gap-2.5"
      :class="project.type === 'video' && 'pt-10 md:pt-16'"
    >
      <div v-for="(row, r) in galleryRows" :key="r" class="gallery-row flex flex-col md:flex-row items-start gap-2.5">
        <figure
          v-for="item in row.items"
          :key="item.src"
          class="w-full md:w-auto overflow-hidden rounded-md bg-white/5 reveal-fade"
          :style="{ '--r': item.ratio }"
        >
          <button
            class="block size-full cursor-zoom-in"
            :aria-label="`Open image ${item.index + 1} of ${galleryImages.length}`"
            @click="lightboxIndex = item.index"
          >
            <img
              :alt="`${project.title} - Image ${item.index + 1}`"
              class="size-full object-cover"
              loading="lazy"
              decoding="async"
              :src="imageSrc(item.src)"
              :srcset="imageSrcset(item.src)"
              sizes="(min-width: 768px) 50vw, 100vw"
            />
          </button>
        </figure>
        <div v-if="row.pad" class="hidden md:block" :style="{ flexGrow: row.pad }" />
      </div>
    </section>

    <Lightbox
      v-if="lightboxIndex !== null"
      v-model:index="lightboxIndex"
      :images="galleryImages"
      :title="project.title"
    />

    <!-- Next project -->
    <section v-if="nextProject" class="container flex items-center justify-center min-h-svh">
      <article class="w-full max-w-2xl mx-auto relative">
        <h3 class="mb-2 text-center uppercase text-primary-dark">Next Project</h3>
        <NuxtLink
          class="relative overflow-hidden group rounded-md transition-opacity duration-300 block reveal-fade"
          :to="`/archive/${nextProject.id}`"
          @mouseenter="playHoverVideo"
          @mouseleave="pauseHoverVideo"
        >
          <div class="w-full relative overflow-hidden aspect-[10/6] z-10 rounded-md">
            <figure class="cover">
              <img
                v-if="nextProject.image"
                :alt="nextProject.title"
                class="cover"
                loading="lazy"
                :src="imageSrc(nextProject.image)"
                :srcset="imageSrcset(nextProject.image)"
                sizes="(min-width: 768px) 42rem, 100vw"
              />
              <video
                v-if="nextProject.coverVideo"
                class="cover transition-opacity duration-300 opacity-0 group-hover:opacity-100 pointer-events-none"
                loop
                muted
                playsinline
                :preload="previewPreload"
                :src="(hdPreviews && nextProject.coverVideoHd) || nextProject.coverVideo"
              ></video>
            </figure>
          </div>
          <div class="mt-2 text-center relative z-20">
            <h4 class="font-secondary text-xs lowercase tracking-widest text-primary-dark mb-1">
              {{ nextProject.category }}
            </h4>
            <h3 class="text-lg uppercase">{{ nextProject.title }}</h3>
          </div>
        </NuxtLink>
      </article>
    </section>
  </div>

  <!-- 404 state -->
  <div v-else class="flex items-center justify-center min-h-svh text-center">
    <div>
      <h1 class="text-2xl uppercase mb-4">Project not found</h1>
      <NuxtLink
        to="/archive/videos"
        class="text-primary-dark hover:text-primary transition-colors uppercase text-sm"
      >
        ← Back to Archive
      </NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch, nextTick } from "vue";
import { useRoute } from "vue-router";
import { useProjects } from "~/composables/useProjects";
import { imageRatio } from "~/data/projects";
import { playHoverVideo, pauseHoverVideo, imageSrc, imageSrcset } from "~/utils/media";

const route = useRoute();
const { projects, getProjectById } = useProjects();

const project = computed(() => getProjectById(route.params.id as string));

if (import.meta.server && !project.value) {
  setResponseStatus(useRequestEvent()!, 404);
}

// Video Player Logic
const videoRef = ref<HTMLVideoElement | null>(null);
const isPlaying = ref(false);
const currentTime = ref(0);
const duration = ref(0);
const activeVideo = ref(0);
// True while a newly selected video loads: keeps the cover and play button from flashing in between.
const switching = ref(false);
const currentVideo = computed(() => project.value?.videos[activeVideo.value] || project.value?.videoUrl);

// Swap the source and start playing it (the click is the user gesture autoplay needs).
const selectVideo = async (i: number) => {
  if (i === activeVideo.value) return;
  switching.value = true;
  activeVideo.value = i;
  isPlaying.value = false;
  currentTime.value = 0;
  duration.value = 0;
  document.getElementById("hero-section")?.scrollIntoView({ behavior: "smooth" });
  await nextTick();
  await videoRef.value?.play().catch(() => {});
  switching.value = false;
};
const isMuted = ref(false);

const showControls = ref(true);
let controlsTimeout = null as any;

const triggerControls = () => {
  showControls.value = true;
  if (controlsTimeout) {
    clearTimeout(controlsTimeout);
    controlsTimeout = null;
  }
  if (isPlaying.value) {
    controlsTimeout = setTimeout(() => {
      showControls.value = false;
    }, 3000);
  }
};

const cancelControlsTimeout = () => {
  showControls.value = true;
  if (controlsTimeout) {
    clearTimeout(controlsTimeout);
    controlsTimeout = null;
  }
};

const onMouseLeaveFigure = () => {
  if (isPlaying.value) {
    showControls.value = false;
    if (controlsTimeout) {
      clearTimeout(controlsTimeout);
      controlsTimeout = null;
    }
  }
};

onBeforeUnmount(() => {
  if (controlsTimeout) {
    clearTimeout(controlsTimeout);
  }
});

const formatTime = (timeInSeconds: number) => {
  if (isNaN(timeInSeconds)) return "00:00";
  const m = Math.floor(timeInSeconds / 60).toString().padStart(2, "0");
  const s = Math.floor(timeInSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
};

const togglePlay = () => {
  if (!videoRef.value) return;
  if (videoRef.value.paused) {
    videoRef.value.play().catch(() => {});
  } else {
    videoRef.value.pause();
  }
};

const onTimeUpdate = () => {
  if (videoRef.value) {
    currentTime.value = videoRef.value.currentTime;
  }
};

// Covers share their video's format, so the player has the right size before metadata loads.
const videoRatio = ref(project.value?.coverRatio ?? 16 / 9);

const onLoadedMetadata = () => {
  if (videoRef.value) {
    duration.value = videoRef.value.duration;
    const { videoWidth, videoHeight } = videoRef.value;
    if (videoWidth && videoHeight) {
      videoRatio.value = videoWidth / videoHeight;
    }
  }
};

onMounted(() => {
  if (project.value?.aspectRatio) {
    const ratio = project.value.aspectRatio;
    if (typeof ratio === 'string' && ratio.includes("/")) {
      const [w, h] = ratio.split("/").map(Number);
      if (w && h) videoRatio.value = w / h;
    } else if (Number(ratio)) {
      videoRatio.value = Number(ratio);
    }
  }
});

const onPlay = () => {
  isPlaying.value = true;
  triggerControls();
};

const onPause = () => {
  isPlaying.value = false;
  cancelControlsTimeout();
};

const seek = (event: Event) => {
  const target = event.target as HTMLInputElement;
  const time = parseFloat(target.value);
  if (videoRef.value) {
    videoRef.value.currentTime = time;
    currentTime.value = time;
  }
};

const toggleMute = () => {
  if (!videoRef.value) return;
  videoRef.value.muted = !videoRef.value.muted;
  isMuted.value = videoRef.value.muted;
};

const toggleFullscreen = () => {
  const hero = document.getElementById("hero-section");
  if (!hero) return;
  if (!document.fullscreenElement) {
    hero.requestFullscreen().catch((err) => {
      console.error(`Error attempting to enable full-screen mode: ${err.message}`);
    });
  } else {
    document.exitFullscreen();
  }
};

const currentIndex = computed(() =>
  projects.findIndex((p) => p.id === project.value?.id),
);
const nextProject = computed(() => {
  if (currentIndex.value === -1) return null;
  return projects[(currentIndex.value + 1) % projects.length];
});

const formatKey = (key: string) => {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (str) => str.toUpperCase());
};

const filteredMetaData = computed(() => {
  if (!project.value?.metaData) return {};
  const meta = { ...project.value.metaData } as Record<string, any>;
  
  // Explicitly remove keys used in the top section
  delete meta.client;
  delete meta.location;
  delete meta.services;
  delete meta.toolsUsed;
  
  // Explicitly remove raw URLs that shouldn't display in text
  delete meta.youtubeUrl;
  delete meta.vimeoUrl;
  delete meta.videoUrl;
  delete meta.photosUrl;
  delete meta.photosUrls;
  delete meta.photos;
  delete meta.coverUrl;
  delete meta.coverImage;
  
  // Remove any keys related to aspect ratio
  return Object.keys(meta)
    .filter(key => !key.toLowerCase().includes('aspect'))
    .reduce((obj, key) => {
      obj[key] = meta[key];
      return obj;
    }, {} as Record<string, any>);
});

const galleryImages = computed(() => project.value?.gallery ?? []);
const lightboxIndex = ref<number | null>(null);

// Greedy rows: close a row at 4 photos or once it is wide enough (sum of ratios ≈ row width / height).
// The last row gets an invisible pad so a lone photo keeps the normal height instead of blowing up.
const ROW_RATIO = 3.6;
const galleryRows = computed(() => {
  const rows: { items: { src: string; ratio: number; index: number }[]; pad: number }[] = [];
  let row: (typeof rows)[number] = { items: [], pad: 0 };
  let sum = 0;
  galleryImages.value.forEach((src, index) => {
    const ratio = imageRatio(src);
    row.items.push({ src, ratio, index });
    sum += ratio;
    if (row.items.length === 4 || sum >= ROW_RATIO) {
      rows.push(row);
      row = { items: [], pad: 0 };
      sum = 0;
    }
  });
  if (row.items.length) rows.push({ ...row, pad: ROW_RATIO - sum });
  return rows;
});

const effectiveImage = computed(() => {
  if (project.value?.image) return project.value.image;
  if (galleryImages.value.length > 0) return galleryImages.value[0];
  return "";
});
const posterUrl = computed(() => imageSrc(effectiveImage.value, 2048));

useSeoMeta({
  title: computed(() => project.value?.title || "Project"),
  ogTitle: computed(() => project.value?.title || "Project"),
  description: computed(() => project.value?.description || project.value?.category),
  ogDescription: computed(() => project.value?.description || project.value?.category),
  ogImage: computed(() => imageSrc(effectiveImage.value)),
  twitterImage: computed(() => imageSrc(effectiveImage.value)),
});

// Hover previews are ~300 KB: preload them on mouse devices so hover starts instantly; touch devices skip them.
const previewPreload = ref<"auto" | "none">("none");
const hdPreviews = ref(false); // 1080p hover clip on high-DPI / very wide screens

onMounted(() => {
  document.body.className = "page-project";
  if (matchMedia("(hover: hover)").matches) previewPreload.value = "auto";
  hdPreviews.value = devicePixelRatio >= 1.5 || innerWidth >= 2000;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          // Optionally unobserve after revealing
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -50px 0px" }
  );

  document.querySelectorAll(".reveal-fade").forEach((el) => {
    observer.observe(el);
  });

  watch(galleryImages, () => {
    nextTick(() => {
      document.querySelectorAll(".reveal-fade").forEach((el) => {
        observer.observe(el);
      });
    });
  });
});
</script>

<style scoped>
.gallery-row > figure {
  aspect-ratio: var(--r);
}
@media (min-width: 48rem) {
  .gallery-row > figure {
    flex: var(--r) 1 0;
    min-width: 0;
  }
}
</style>

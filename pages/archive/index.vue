<template>
  <div class="flex flex-col pt-24 pb-12 md:pt-36 md:pb-24 gap-y-12 md:gap-y-24">
    <!-- Pill selector: stays under the logo while scrolling; the inner pill slides to the active tab. -->
    <nav class="sticky top-20 md:top-28 z-30 flex justify-center" aria-label="Archive sections">
      <div class="relative grid grid-cols-2 p-1 rounded-full bg-black/40 backdrop-blur-md ring-1 ring-white/10">
        <span
          class="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-primary transition-transform duration-[600ms] ease-[cubic-bezier(0.76,0,0.24,1)]"
          :class="activeTab === 'photo' && 'translate-x-full'"
          aria-hidden="true"
        ></span>
        <NuxtLink
          v-for="tab in tabs"
          :key="tab.to"
          :to="tab.to"
          class="relative px-6 py-2.5 text-xs uppercase leading-none text-center transition-colors duration-300"
          :class="activeTab === tab.type ? 'text-black' : 'text-primary-dark hover:text-primary'"
          :aria-current="activeTab === tab.type ? 'page' : undefined"
        >
          {{ tab.label }}
        </NuxtLink>
      </div>
    </nav>
    <!-- Switching tab slides the grids sideways: Photos comes in from the right, Videos from the left. -->
    <div class="relative overflow-x-clip">
    <Transition :name="activeTab === 'photo' ? 'tab-next' : 'tab-prev'">
    <div :key="activeTab" class="flex flex-col">
    <!-- Justified rows: one height per row, each cover as wide as its own format. Two layouts, one per breakpoint. -->
    <section
      v-for="layout in layouts"
      :key="layout.key"
      class="container flex-col gap-2.5"
      :class="layout.class"
    >
      <div v-for="(row, r) in layout.rows" :key="r" class="flex items-start gap-2.5">
        <NuxtLink
          v-for="{ project, ratio } in row.items"
          :key="project.id"
          class="relative overflow-hidden group rounded-md transition-opacity duration-500 opacity-100 reveal-fade"
          :style="{ flex: `${ratio * 100} 1 0`, aspectRatio: ratio, minWidth: 0 }"
          :to="`/archive/${project.id}`"
          @mouseenter="playHoverVideo"
          @mouseleave="pauseHoverVideo"
        >
          <figure class="cover bg-white/5">
            <!-- lazy: covers of the hidden layout never download; the first row is fetched first -->
            <img
              v-if="project.image"
              :alt="project.title"
              class="cover"
              loading="lazy"
              :fetchpriority="r === 0 ? 'high' : 'auto'"
              decoding="async"
              :src="imageSrc(project.image)"
              :srcset="imageSrcset(project.image)"
              :sizes="`${vw(ratio, row)}vw`"
            />
            <video
              v-if="project.coverVideo"
              class="cover transition-opacity duration-300 pointer-events-none opacity-0 group-hover:opacity-100"
              loop
              muted
              playsinline
              preload="none"
              :src="(hdPreviews && project.coverVideoHd) || project.coverVideo"
            ></video>
          </figure>
          <!-- touch screens have no hover: a blurred lower third carries the title instead -->
          <div class="absolute inset-x-0 bottom-0 z-20 hidden [@media(hover:none)]:block px-3 pt-6 pb-2.5 bg-black/25 backdrop-blur-md [mask-image:linear-gradient(to_top,black_65%,transparent)]">
            <div class="text-[0.625rem] font-secondary lowercase tracking-widest text-primary-dark truncate">
              {{ project.category }}
            </div>
            <div class="text-xs uppercase leading-tight line-clamp-2">{{ project.title }}</div>
          </div>
          <div class="absolute inset-0 z-30 flex flex-col items-center justify-center p-4 opacity-0 bg-black/50 group-hover:opacity-100 transition-opacity duration-500 [@media(hover:none)]:hidden">
            <div class="w-full max-w-xl text-balance mx-auto text-center">
              <h4 class="text-xs font-secondary lowercase tracking-widest text-primary-dark mb-1">
                {{ project.category }}
              </h4>
              <h3 class="text-lg uppercase">{{ project.title }}</h3>
            </div>
          </div>
        </NuxtLink>
        <!-- keeps a short last row at normal height -->
        <div v-if="row.pad > 0" :style="{ flex: `${row.pad * 100} 1 0` }" aria-hidden="true"></div>
      </div>
    </section>
    </div>
    </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from "vue";
import { useProjects } from "~/composables/useProjects";
import type { Project } from "~/data/projects";
import { playHoverVideo, pauseHoverVideo, imageSrc, imageSrcset } from "~/utils/media";

// One page for /archive, /archive/videos and /archive/photos. The fixed key keeps it mounted across
// tabs, so only the grid slides instead of the whole page fading out and in.
// Between tabs the router doesn't jump to the top: the watch on activeTab glides there instead.
definePageMeta({
  path: "/archive/:tab(videos|photos)?",
  key: "archive",
  scrollToTop: (to, from) => to.name !== from.name,
});

const route = useRoute();
const activeTab = computed(() => (route.params.tab === "photos" ? "photo" : "video"));
const tabs = [
  { type: "video", label: "Videos", to: "/archive/videos" },
  { type: "photo", label: "Photos", to: "/archive/photos" },
] as const;

useSeoMeta({
  title: () => (activeTab.value === "photo" ? "Photos — Archive" : "Videos — Archive"),
  ogTitle: () => (activeTab.value === "photo" ? "Photos — Archive" : "Videos — Archive"),
  description: "Explore the complete portfolio and archive of works by Giuseppe Caruso.",
  ogDescription: "Explore the complete portfolio and archive of works by Giuseppe Caruso.",
});

const { projects } = useProjects();


const filteredProjects = computed(() => {
  return projects.filter((project) => project.type === activeTab.value);
});

// Greedy rows: close a row when adding the next cover would land further from the target width/height ratio.
const toRows = (target: number, max: number) => {
  const rows: { items: { project: Project; ratio: number }[]; pad: number }[] = [];
  let row: (typeof rows)[number] = { items: [], pad: 0 };
  let sum = 0;
  for (const project of filteredProjects.value) {
    const ratio = project.coverRatio;
    if (row.items.length && (row.items.length === max || Math.abs(sum - target) < Math.abs(sum + ratio - target))) {
      rows.push(row);
      row = { items: [], pad: 0 };
      sum = 0;
    }
    row.items.push({ project, ratio });
    sum += ratio;
  }
  if (row.items.length) rows.push({ ...row, pad: target - sum });
  return rows;
};
// Share of the viewport a cover takes in its row, for the responsive image sizes.
const vw = (ratio: number, row: { items: { ratio: number }[]; pad: number }) =>
  Math.ceil((100 * ratio) / (row.items.reduce((a, i) => a + i.ratio, 0) + Math.max(0, row.pad)));
// shortcut: both layouts are rendered and one is hidden by CSS (no hydration shift); fine for ~20 projects.
const layouts = computed(() => [
  { key: "desktop", class: "hidden md:flex", rows: toRows(3.2, 4) },
  { key: "mobile", class: "flex md:hidden", rows: toRows(1.2, 2) },
]);

let observer: IntersectionObserver | null = null;

const observeElements = () => {
  if (observer) {
    observer.disconnect();
  }

  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          // mouse devices: start buffering the hover clip once its card is on screen
          if (canHover) entry.target.querySelector("video")?.setAttribute("preload", "auto");
          observer?.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -50px 0px" }
  );

  document.querySelectorAll(".reveal-fade").forEach((el) => {
    observer?.observe(el);
  });
};

// Same curve and length as the grid swipe, so the page rises while the grids slide.
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
let scrollFrame = 0;
const glideToTop = () => {
  cancelAnimationFrame(scrollFrame);
  const start = scrollY;
  if (!start) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return scrollTo(0, 0);
  const duration = Math.min(1100, 500 + start / 6);
  const t0 = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / duration);
    scrollTo(0, start * (1 - easeInOut(t)));
    if (t < 1) scrollFrame = requestAnimationFrame(step);
  };
  scrollFrame = requestAnimationFrame(step);
};
// a wheel or touch stops the glide instead of fighting it
const stopGlide = () => cancelAnimationFrame(scrollFrame);

watch(activeTab, () => {
  glideToTop();
  nextTick(() => {
    observeElements();
  });
});

// Hover clips buffer only for cards on screen (see the observer), and only on mouse devices.
let canHover = false;
// 1080p clips (1-4 MB) where the 384p ones would look soft: high-DPI or very wide screens.
const hdPreviews = ref(false);

onMounted(() => {
  document.body.className = "page-archive";
  canHover = matchMedia("(hover: hover)").matches;
  hdPreviews.value = devicePixelRatio >= 1.5 || innerWidth >= 2000;
  observeElements();
  addEventListener("wheel", stopGlide, { passive: true });
  addEventListener("touchstart", stopGlide, { passive: true });
});

onBeforeUnmount(() => {
  stopGlide();
  removeEventListener("wheel", stopGlide);
  removeEventListener("touchstart", stopGlide);
  if (observer) {
    observer.disconnect();
  }
});
</script>

<style scoped>
.tab-next-enter-active,
.tab-next-leave-active,
.tab-prev-enter-active,
.tab-prev-leave-active {
  transition:
    transform 0.8s cubic-bezier(0.76, 0, 0.24, 1),
    opacity 0.8s cubic-bezier(0.76, 0, 0.24, 1);
}
/* the outgoing grid floats on top of the incoming one while both slide */
.tab-next-leave-active,
.tab-prev-leave-active {
  position: absolute;
  inset: 0 0 auto 0;
}
.tab-next-enter-from,
.tab-prev-leave-to {
  transform: translateX(100%);
  opacity: 0.3;
}
.tab-next-leave-to,
.tab-prev-enter-from {
  transform: translateX(-100%);
  opacity: 0.3;
}
@media (prefers-reduced-motion: reduce) {
  .tab-next-enter-active,
  .tab-next-leave-active,
  .tab-prev-enter-active,
  .tab-prev-leave-active {
    transition: opacity 0.2s ease;
  }
  .tab-next-enter-from,
  .tab-next-leave-to,
  .tab-prev-enter-from,
  .tab-prev-leave-to {
    transform: none;
    opacity: 0;
  }
}
</style>

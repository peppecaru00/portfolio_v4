<template>
  <div class="flex flex-col pt-24 pb-12 md:pt-36 md:pb-24 gap-y-12 md:gap-y-24">
    <nav class="container flex items-center justify-center overflow-x-auto scrollbar-none">
      <div class="inline-flex gap-x-2.5">
        <button 
          class="button whitespace-nowrap" 
          :class="{ active: activeTab === 'video' }" 
          @click="activeTab = 'video'"
        >
          Videos
        </button>
        <button 
          class="button whitespace-nowrap" 
          :class="{ active: activeTab === 'photo' }" 
          @click="activeTab = 'photo'"
        >
          Photos
        </button>
      </div>
    </nav>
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
          <div class="absolute inset-0 z-30 flex flex-col items-center justify-center p-4 opacity-0 bg-black/50 group-hover:opacity-100 transition-opacity duration-500">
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
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from "vue";
import { useProjects } from "~/composables/useProjects";
import type { Project } from "~/data/projects";
import { playHoverVideo, pauseHoverVideo, imageSrc, imageSrcset } from "~/utils/media";

useSeoMeta({
  title: "Archive",
  ogTitle: "Archive",
  description: "Explore the complete portfolio and archive of works by Giuseppe Caruso.",
  ogDescription: "Explore the complete portfolio and archive of works by Giuseppe Caruso.",
});

const { projects } = useProjects();

const activeTab = useState<'video' | 'photo'>('archive-active-tab', () => 'video');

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

watch(activeTab, () => {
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
});

onBeforeUnmount(() => {
  if (observer) {
    observer.disconnect();
  }
});
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed inset-0 z-[9000] flex items-center justify-center bg-black/70 backdrop-blur-xl select-none"
      role="dialog"
      aria-modal="true"
      :aria-label="`${title} – image ${index + 1} of ${images.length}`"
      @click.self="close"
    >
      <!-- Stage: owns all pointer gestures (touch-action none = the browser does no native pinch/scroll here) -->
      <div
        ref="stage"
        class="absolute inset-0 flex items-center justify-center overflow-hidden touch-none"
        :class="scale > 1 ? 'cursor-grab' : ''"
        @wheel.prevent="onWheel"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
        @click="onBackdropClick"
        @dblclick="onDoubleClick"
      >
        <!-- old and new photo overlap while they slide in the direction of travel -->
        <Transition :name="direction > 0 ? 'lb-next' : 'lb-prev'">
          <div :key="images[index]" class="absolute inset-0 flex items-center justify-center pointer-events-none">
            <img
              ref="img"
              :src="imageSrc(images[index], 2048)"
              :alt="`${title} - Image ${index + 1}`"
              class="pointer-events-auto max-w-[92vw] max-h-[86svh] md:max-w-[86vw] object-contain rounded-md will-change-transform"
              :class="pointers.size ? '' : 'transition-transform duration-200 ease-out'"
              :style="{ transform: `translate(${x}px, ${y}px) scale(${scale})` }"
              draggable="false"
            />
          </div>
        </Transition>
      </div>

      <button
        ref="closeBtn"
        class="absolute top-4 right-4 z-10 button"
        aria-label="Close"
        @click="close"
      >
        Close
      </button>
      <span class="absolute top-6 left-4 z-10 text-xs tracking-widest text-primary-dark">
        {{ index + 1 }} / {{ images.length }}
      </span>

      <template v-if="images.length > 1">
        <button
          class="absolute left-2 md:left-6 top-1/2 -translate-y-1/2 z-10 button size-11 !p-0"
          aria-label="Previous image"
          @click="go(-1)"
        >
          <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <button
          class="absolute right-2 md:right-6 top-1/2 -translate-y-1/2 z-10 button size-11 !p-0"
          aria-label="Next image"
          @click="go(1)"
        >
          <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      </template>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { imageSrc } from "~/utils/media";

const props = defineProps<{ images: string[]; title: string }>();
// v-model:index – the parent unmounts the lightbox when this becomes null
const model = defineModel<number | null>("index", { required: true });
const index = computed({ get: () => model.value ?? 0, set: (v) => (model.value = v) });

const MAX_SCALE = 5;
const stage = ref<HTMLElement | null>(null);
const img = ref<HTMLImageElement | null>(null);
const closeBtn = ref<HTMLButtonElement | null>(null);
const scale = ref(1);
const x = ref(0);
const y = ref(0);

const close = () => (model.value = null);
// A drag that ends on the backdrop fires a click too: only a real click closes.
let moved = false;
let downOnBackdrop = false;
const onBackdropClick = () => {
  if (!moved && downOnBackdrop) close();
};
const direction = ref(1);
const go = (step: number) => {
  direction.value = step;
  index.value = (index.value + step + props.images.length) % props.images.length;
};
// Warm the cache for the neighbours, so the next photo is ready when it slides in.
const preloadNeighbours = () => {
  for (const step of [1, -1]) {
    const n = props.images.length;
    new Image().src = imageSrc(props.images[(index.value + step + n) % n], 2048);
  }
};
watch(index, preloadNeighbours);
const resetZoom = () => {
  scale.value = 1;
  x.value = 0;
  y.value = 0;
};
watch(index, resetZoom);

// Keep the zoomed image covering the stage: pan at most to its edges.
const clampPan = () => {
  const el = img.value;
  if (!el) return;
  const maxX = Math.max(0, (el.offsetWidth * scale.value - (stage.value?.clientWidth ?? 0)) / 2);
  const maxY = Math.max(0, (el.offsetHeight * scale.value - (stage.value?.clientHeight ?? 0)) / 2);
  x.value = Math.min(maxX, Math.max(-maxX, x.value));
  y.value = Math.min(maxY, Math.max(-maxY, y.value));
};

/** Zoom to `next`, keeping the screen point (px, py) – relative to the stage centre – fixed under the cursor/fingers. */
const zoomAt = (next: number, px: number, py: number, from = { s: scale.value, x: x.value, y: y.value }) => {
  const s = Math.min(MAX_SCALE, Math.max(1, next));
  x.value = px - (s / from.s) * (px - from.x);
  y.value = py - (s / from.s) * (py - from.y);
  scale.value = s;
  if (s === 1) resetZoom();
  else clampPan();
};

const fromCenter = (e: { clientX: number; clientY: number }) => {
  const r = stage.value!.getBoundingClientRect();
  return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2] as const;
};

const onDoubleClick = (e: MouseEvent) => {
  if (scale.value > 1) return resetZoom();
  const [px, py] = fromCenter(e);
  zoomAt(2.5, px, py);
};

const onWheel = (e: WheelEvent) => {
  const [px, py] = fromCenter(e);
  zoomAt(scale.value * Math.exp(-e.deltaY * 0.0012), px, py);
};

// Pointer gestures: 1 pointer = pan (zoomed) or swipe (not zoomed); 2 pointers = pinch zoom.
const pointers = ref(new Map<number, { x: number; y: number }>());
let start: { s: number; x: number; y: number; dist: number; mid: readonly [number, number]; px: number; py: number } | null = null;

const snapshot = () => {
  const [a, b] = [...pointers.value.values()];
  const dist = b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  const mid = fromCenter(b ? { clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 } : { clientX: a.x, clientY: a.y });
  start = { s: scale.value, x: x.value, y: y.value, dist, mid, px: a.x, py: a.y };
};

const onPointerDown = (e: PointerEvent) => {
  if (e.button !== 0) return;
  stage.value?.setPointerCapture(e.pointerId);
  pointers.value.set(e.pointerId, { x: e.clientX, y: e.clientY });
  moved = false;
  downOnBackdrop = e.target === stage.value;
  snapshot();
};

const onPointerMove = (e: PointerEvent) => {
  if (!pointers.value.has(e.pointerId) || !start) return;
  pointers.value.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (Math.hypot(e.clientX - start.px, e.clientY - start.py) > 5) moved = true;
  const pts = [...pointers.value.values()];
  if (pts.length >= 2) {
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    const mid = fromCenter({ clientX: (pts[0].x + pts[1].x) / 2, clientY: (pts[0].y + pts[1].y) / 2 });
    // zoom around the starting midpoint, then follow the fingers as they move
    zoomAt((start.s * dist) / start.dist, start.mid[0], start.mid[1], start);
    x.value += mid[0] - start.mid[0];
    y.value += mid[1] - start.mid[1];
    clampPan();
  } else if (scale.value > 1) {
    x.value = start.x + (e.clientX - start.px);
    y.value = start.y + (e.clientY - start.py);
    clampPan();
  }
};

const onPointerUp = (e: PointerEvent) => {
  if (!pointers.value.has(e.pointerId)) return;
  const wasSingle = pointers.value.size === 1;
  pointers.value.delete(e.pointerId);
  // Horizontal swipe on a non-zoomed image changes photo (touch devices).
  if (wasSingle && start && scale.value === 1 && e.pointerType !== "mouse") {
    const dx = e.clientX - start.px;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - start.py)) go(dx < 0 ? 1 : -1);
  }
  if (pointers.value.size) snapshot();
  else start = null;
};

const onKey = (e: KeyboardEvent) => {
  if (e.key === "Escape") close();
  else if (e.key === "ArrowRight") go(1);
  else if (e.key === "ArrowLeft") go(-1);
};

let lastFocus: Element | null = null;
onMounted(() => {
  lastFocus = document.activeElement;
  document.documentElement.style.overflow = "hidden";
  window.addEventListener("keydown", onKey);
  closeBtn.value?.focus();
  preloadNeighbours();
});
onBeforeUnmount(() => {
  document.documentElement.style.overflow = "";
  window.removeEventListener("keydown", onKey);
  (lastFocus as HTMLElement | null)?.focus?.();
});
</script>

<style scoped>
.lb-next-enter-active,
.lb-next-leave-active,
.lb-prev-enter-active,
.lb-prev-leave-active {
  transition:
    transform 0.55s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.4s ease,
    filter 0.4s ease;
}
.lb-next-enter-from,
.lb-prev-leave-to {
  transform: translateX(12%) scale(0.94);
  opacity: 0;
  filter: blur(8px);
}
.lb-next-leave-to,
.lb-prev-enter-from {
  transform: translateX(-12%) scale(0.94);
  opacity: 0;
  filter: blur(8px);
}
@media (prefers-reduced-motion: reduce) {
  .lb-next-enter-active,
  .lb-next-leave-active,
  .lb-prev-enter-active,
  .lb-prev-leave-active {
    transition: opacity 0.2s ease;
  }
  .lb-next-enter-from,
  .lb-next-leave-to,
  .lb-prev-enter-from,
  .lb-prev-leave-to {
    transform: none;
    filter: none;
  }
}
</style>

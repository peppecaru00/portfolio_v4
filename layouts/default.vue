<template>
  <div class="flex flex-col min-h-svh" id="layout-wrapper">
    <!-- Mouse Follower -->
    <div
      class="fixed -top-2 -left-2 z-[9999] hidden bg-white rounded-full pointer-events-none follower md:pointer-fine:block size-4 mix-blend-difference will-change-transform"
    ></div>

    <AppHeader />
    
    <main
      class="relative z-10 flex flex-col flex-1 h-full max-w-full"
      id="main-content"
    >
      <slot />
    </main>

    <AppFooter />
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount } from "vue";

onMounted(() => {
  // Move the dot only when the mouse moves (no permanent rAF loop).
  const onMouseMove = (e) => {
    const follower = document.querySelector(".follower");
    if (follower) follower.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  };

  const handleFullscreenChange = () => {
    const follower = document.querySelector(".follower");
    if (!follower) return;

    const fsElement = document.fullscreenElement || document.webkitFullscreenElement;

    if (fsElement) {
      fsElement.appendChild(follower);
    } else {
      const wrapper = document.getElementById("layout-wrapper");
      if (wrapper) wrapper.prepend(follower);
    }
  };

  window.addEventListener("mousemove", onMouseMove, { passive: true });
  document.addEventListener("fullscreenchange", handleFullscreenChange);
  document.addEventListener("webkitfullscreenchange", handleFullscreenChange);

  onBeforeUnmount(() => {
    window.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("fullscreenchange", handleFullscreenChange);
    document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
  });
});
</script>

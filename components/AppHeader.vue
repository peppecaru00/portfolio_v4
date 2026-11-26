<template>
  <div>
    <!-- Center Logo -->
    <div
      class="fixed inset-x-0 z-20 p-4 mix-blend-difference bg-transparent flex items-center justify-center"
    >
      <h1 class="m-0 p-0 leading-none flex flex-col items-center">
        <NuxtLink
          class="transition-all duration-1000 flex flex-col items-center opacity-100"
          to="/"
        >
          <span class="transform text-2xl md:text-4xl font-script tracking-widest text-center whitespace-nowrap block">
            Shot by 
          </span>
          <span class="text-3xl md:text-6xl font-primary translate-y-[-0.7rem] md:translate-y-[-1.2rem] uppercase font-[900] text-center whitespace-nowrap block">
            GIUSEPPE CARUSO
          </span>
        </NuxtLink>
      </h1>
    </div>

    <!-- Navigation Header -->
    <header class="container fixed inset-x-0 z-40 py-4">
      <nav class="items-start w-full text-sm leading-none flex justify-between">
        <div class="transition-opacity duration-1000 opacity-100">
          <ul class="uppercase [&_a]:text-primary hidden md:flex gap-x-4">
            <li>
              <NuxtLink
                class="text-primary-dark hover:text-primary transition-colors"
                to="/archive/videos"
                active-class="text-primary"
              >
                Archive
              </NuxtLink>
            </li>
            <li>
              <NuxtLink
                class="text-primary-dark hover:text-primary transition-colors"
                to="/about/"
                active-class="text-primary"
              >
                About
              </NuxtLink>
            </li>
          </ul>
        </div>
        <div class="flex justify-end transition-opacity duration-1000 opacity-100">
          <button
            @click="isMenuOpen = !isMenuOpen"
            :aria-expanded="isMenuOpen"
            aria-controls="mobile-menu"
            class="uppercase cursor-pointer md:hidden"
          >
            {{ isMenuOpen ? "Close" : "Menu" }}
          </button>
        </div>
      </nav>
    </header>

    <!-- Mobile Menu -->
    <nav
      id="mobile-menu"
      class="fixed inset-0 w-full h-dvh bg-black flex z-30 transition-opacity duration-300 md:hidden"
      :class="isMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none invisible'"
    >
      <div class="flex flex-col items-center justify-center flex-1 pt-24 pb-8 text-center gap-y-12">
        <ul class="flex flex-col items-center justify-center flex-1 text-lg uppercase gap-y-2">
          <li>
            <NuxtLink
              @click="isMenuOpen = false"
              class="text-primary-dark hover:text-primary transition-colors"
              to="/archive/videos"
              active-class="text-primary"
            >
              Archive
            </NuxtLink>
          </li>
          <li>
            <NuxtLink
              @click="isMenuOpen = false"
              class="text-primary-dark hover:text-primary transition-colors"
              to="/about/"
              active-class="text-primary"
            >
              About
            </NuxtLink>
          </li>
        </ul>
        <div>
          <ul class="text-base leading-tight flex flex-col gap-y-1 text-primary-dark [&_a]:hover:text-primary [&_a]:transition-colors flex items-center justify-center text-sm text-center md:hidden">
            <li>
              <NuxtLink to="mailto:giuseppe.caruso.sc@gmail.com">giuseppe.caruso.sc@gmail.com</NuxtLink>
            </li>
            <li class="flex gap-2">
              <NuxtLink to="https://www.instagram.com/peppecaruso.it/" target="_blank" rel="noopener">Instagram</NuxtLink>
              <NuxtLink to="https://www.linkedin.com/in/giuseppecaruso00/" target="_blank" rel="noopener">LinkedIn</NuxtLink>
            </li>
            <li>
              <NuxtLink to="tel:+393925808834">+39 3925808834</NuxtLink>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue';
const isMenuOpen = ref(false);
// Close the menu on any navigation (incl. logo / back button), not only menu-link clicks.
watch(() => useRoute().fullPath, () => (isMenuOpen.value = false));
</script>

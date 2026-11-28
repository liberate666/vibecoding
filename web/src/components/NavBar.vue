<script setup>
import { computed } from 'vue';
import { store } from '../store';

const links = [
  { to: '/', label: '首页' },
  { to: '/friends', label: 'AI 朋友' },
  { to: '/lab', label: '破冰实验室' },
  { to: '/journal', label: '心情日记' },
];

const userName = computed(() => store.state?.user?.name || '小纸');
</script>

<template>
  <header class="nav">
    <div class="nav__inner">
      <router-link to="/" class="nav__logo">
        <span class="nav__logo-mark">💌</span>
        <span class="nav__logo-text">纸间来信</span>
      </router-link>

      <nav class="nav__links">
        <router-link
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="nav__link"
          :class="{ 'router-link-active': link.to === '/' ? $route.path === '/' : $route.path.startsWith(link.to) }"
        >
          {{ link.label }}
        </router-link>
      </nav>

      <div class="nav__user" :title="`你好，${userName}`">
        <span class="nav__avatar">{{ userName.slice(0, 1) }}</span>
      </div>
    </div>
  </header>
</template>

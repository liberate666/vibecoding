<script setup>
import { onMounted } from 'vue';
import { store } from './store';
import NavBar from './components/NavBar.vue';

onMounted(() => {
  store.load();
});
</script>

<template>
  <div class="app-shell">
    <NavBar />

    <main class="app-main">
      <div v-if="!store.ready && !store.error" class="app-loading">
        <div class="app-loading__note">正在摊开手账…</div>
      </div>

      <div v-else-if="store.error" class="app-error paper-card">
        <h2>手账暂时打不开</h2>
        <p>{{ store.error }}</p>
        <p class="muted">请确认服务端已启动（默认 http://localhost:3001）。</p>
        <button class="btn" @click="store.load()">再试一次</button>
      </div>

      <router-view v-else-if="store.state" v-slot="{ Component }">
        <transition name="page" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>

      <div v-else class="app-loading">
        <div class="app-loading__note">正在摊开手账…</div>
      </div>
    </main>

    <footer class="app-footer">
      <span>纸间来信 · Between the Lines</span>
      <span class="app-footer__dot">·</span>
      <span>让每一次陌生的对话，都有一个温柔的开始。</span>
    </footer>
  </div>
</template>

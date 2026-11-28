<script setup>
import { RouterLink, RouterView } from 'vue-router'
import { store } from './store'
</script>

<template>
  <header class="site-header">
    <div class="header-inner">
      <RouterLink class="logo" to="/">
        <span class="seal">手账</span>
        <span>
          纸间来信
          <small>between the lines</small>
        </span>
      </RouterLink>
      <nav class="nav">
        <RouterLink to="/">首页</RouterLink>
        <RouterLink to="/friends">AI 朋友</RouterLink>
        <RouterLink to="/icebreaker">破冰实验室</RouterLink>
        <RouterLink to="/journal">心情手账</RouterLink>
      </nav>
    </div>
  </header>

  <main class="app-shell">
    <RouterView />
  </main>

  <footer class="site-footer">
    <div class="foot-hand">每一句话，都值得被温柔接住。</div>
    <div>纸间来信 · AI 角色均为虚拟角色 · 你的记录只保存在当前浏览器会话中</div>
  </footer>

  <Transition name="toast">
    <div v-if="store.toast" class="toast">
      <span class="emoji">{{ store.toast.emoji }}</span>
      <span>{{ store.toast.text }}</span>
    </div>
  </Transition>
</template>

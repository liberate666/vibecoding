<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '../api'
import { showToast } from '../store'

const loading = ref(true)
const characters = ref([])

onMounted(async () => {
  try {
    const res = await api.characters()
    characters.value = res.characters
  } catch (error) {
    showToast(error.message, '🌫️')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="page-head fade-up">
    <div>
      <div class="kicker">Make a new friend</div>
      <h1>认识一个新朋友</h1>
      <p>每位 AI 角色都有自己的性格和说话方式。选一个让你觉得放松的，从一句「你好」开始。</p>
    </div>
    <RouterLink class="btn ghost" to="/icebreaker">先练一句开场白</RouterLink>
  </div>

  <div v-if="loading" class="loading-line">正在把角色卡片摆上桌……</div>

  <div v-else class="friend-grid">
    <article
      v-for="(c, index) in characters"
      :key="c.id"
      class="card friend-card fade-up"
      :class="index % 2 === 0 ? 'tilt-l' : 'tilt-r'"
    >
      <div class="avatar-circle" :style="{ background: c.color }">{{ c.avatar }}</div>
      <div>
        <div class="row" style="gap: 8px">
          <h2>{{ c.name }}</h2>
          <span class="tag">{{ c.role }}</span>
        </div>
        <p class="desc">{{ c.description }}</p>
        <div class="row" style="gap: 5px; margin-bottom: 6px">
          <span v-for="t in c.traits" :key="t" class="tag">{{ t }}</span>
        </div>
        <div class="row small-text" style="margin-bottom: 14px">
          <span>「{{ c.tagline }}」</span>
        </div>
        <RouterLink class="btn small" :to="`/friends/${c.id}`">开始聊天 →</RouterLink>
      </div>
    </article>
  </div>

  <section class="card pink tape" style="margin-top: 24px">
    <div class="kicker">Little reminder</div>
    <p class="small-text" style="margin: 8px 0 0; line-height: 1.9">
      这里的角色由程序模拟生成，是陪你练习的虚拟朋友，不是真人。它们不会评判你，也不会把你的话告诉任何人。
      如果聊得开心，记得把现实里的那句「你好」也说出口。
    </p>
  </section>
</template>

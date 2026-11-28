<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '../api'
import { showToast } from '../store'

const loading = ref(true)
const data = ref(null)
const busy = ref(false)

const moods = [
  { value: 1, label: '低落', emoji: '🌧️' },
  { value: 2, label: '疲惫', emoji: '🌫️' },
  { value: 3, label: '平静', emoji: '🍃' },
  { value: 4, label: '开心', emoji: '🌤️' },
  { value: 5, label: '超棒', emoji: '🌈' },
]

async function load() {
  loading.value = true
  try {
    data.value = await api.home()
  } catch (error) {
    showToast(error.message, '🌫️')
  } finally {
    loading.value = false
  }
}

async function completeTask() {
  if (!data.value?.daily_task || busy.value) return
  busy.value = true
  try {
    const res = await api.completeTask(data.value.daily_task.id)
    showToast(`收到贴纸 · ${res.sticker.emoji} ${res.sticker.name}`, res.sticker.emoji)
    await load()
  } catch (error) {
    showToast(error.message, '🌫️')
  } finally {
    busy.value = false
  }
}

async function checkMood(mood) {
  if (busy.value) return
  busy.value = true
  try {
    await api.saveDiary({ mood })
    const picked = moods.find((m) => m.value === mood)
    showToast(`今天的心情已收进手账 · ${picked.emoji}`, picked.emoji)
    await load()
  } catch (error) {
    showToast(error.message, '🌫️')
  } finally {
    busy.value = false
  }
}

async function drawTopic() {
  if (busy.value) return
  busy.value = true
  try {
    const res = await api.drawTopic()
    data.value.daily_topic = res.topic
  } catch (error) {
    showToast(error.message, '🌫️')
  } finally {
    busy.value = false
  }
}

async function toggleFavorite() {
  if (!data.value?.daily_topic || busy.value) return
  busy.value = true
  try {
    const res = await api.favoriteTopic(data.value.daily_topic.id)
    data.value.daily_topic.favorite = res.favorite
    showToast(res.favorite ? '收藏进话题抽屉啦' : '已取消收藏', res.favorite ? '💌' : '🍃')
  } catch (error) {
    showToast(error.message, '🌫️')
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <div v-if="loading" class="loading-line">正在翻开手账本……</div>

  <template v-else-if="data">
    <section class="card tape hero fade-up">
      <div>
        <div class="kicker">A letter between the lines</div>
        <h1>
          {{ data.greeting }}，<br />
          今天也要<span class="mark">勇敢一点点</span>。
        </h1>
        <p>
          一本会说话的社交手账。练一句开场白，抽一张话题卡，把今天的心情留在纸页上。
        </p>
        <div class="hero-actions">
          <RouterLink class="btn" to="/friends">开始今天的社交探索</RouterLink>
          <RouterLink class="btn ghost" to="/icebreaker">去抽一张话题卡</RouterLink>
        </div>
      </div>
      <aside class="hero-note">
        <div class="note-label">今日一句</div>
        <div class="note-text">{{ data.affirmation }}</div>
        <div class="note-date">{{ data.date_label }}</div>
      </aside>
    </section>

    <div class="home-grid">
      <section class="card tape tilt-l fade-up">
        <div class="section-title">今日社交任务 <span class="sub">DAY {{ data.daily_task?.day_index || 1 }}</span></div>
        <template v-if="data.daily_task">
          <div class="task-check">
            <div class="box" :class="{ done: data.daily_task.completed }">
              {{ data.daily_task.completed ? '✓' : data.daily_task.sticker_emoji }}
            </div>
            <div>
              <div class="task-title">{{ data.daily_task.title }}</div>
              <div class="small-text">{{ data.daily_task.hint }}</div>
              <div class="task-meta">
                完成奖励 · {{ data.daily_task.sticker_emoji }} {{ data.daily_task.sticker_name }}
              </div>
            </div>
          </div>
          <div class="progress-line">
            <div class="row space-between small-text">
              <span>成长进度</span>
              <span>{{ data.progress.done }} / {{ data.progress.total }}</span>
            </div>
            <div class="bar">
              <span
                :style="{ width: (data.progress.done / Math.max(1, data.progress.total)) * 100 + '%' }"
              ></span>
            </div>
          </div>
          <button
            class="btn ghost small"
            style="margin-top: 16px"
            :disabled="data.daily_task.completed || busy"
            @click="completeTask"
          >
            {{ data.daily_task.completed ? '今天已经打卡啦' : '我完成了，收下贴纸' }}
          </button>
        </template>
        <div v-else class="empty">今天的任务还在路上。</div>
      </section>

      <section class="card tilt-r fade-up">
        <div class="section-title">今日心情 <span class="sub">MOOD</span></div>
        <template v-if="data.mood">
          <div class="mood-recorded">
            <span class="emoji">{{ data.mood.mood_emoji }}</span>
            <div>
              <div class="task-title" style="font-size: 19px">
                今天的心情：{{ data.mood.mood_label }}
              </div>
              <div class="small-text">已经写进 {{ data.mood.date_label }} 的手账</div>
            </div>
          </div>
          <RouterLink class="btn ghost small" to="/journal">去手账里多写两句</RouterLink>
        </template>
        <template v-else>
          <div class="small-text">今天过得怎么样？选一个最接近的心情。</div>
          <div class="mood-row">
            <button
              v-for="m in moods"
              :key="m.value"
              class="mood-btn"
              :disabled="busy"
              @click="checkMood(m.value)"
            >
              <span class="emoji">{{ m.emoji }}</span>
              <span class="label">{{ m.label }}</span>
            </button>
          </div>
        </template>
      </section>

      <section class="card wide fade-up">
        <div class="section-title">遇见你的 AI 朋友 <span class="sub">SAY HI</span></div>
        <div class="characters">
          <RouterLink
            v-for="c in data.characters"
            :key="c.id"
            class="card character-card"
            :to="`/friends/${c.id}`"
          >
            <div class="avatar-circle" :style="{ background: c.color }">{{ c.avatar }}</div>
            <h3>{{ c.name }}</h3>
            <div class="role">{{ c.role }}</div>
            <div class="tagline">{{ c.tagline }}</div>
            <div class="traits">
              <span v-for="t in c.traits" :key="t" class="tag">{{ t }}</span>
            </div>
            <div class="open">开始聊天 →</div>
          </RouterLink>
        </div>
      </section>

      <section class="card tilt-l fade-up">
        <div class="section-title">今日破冰话题 <span class="sub">TOPIC</span></div>
        <template v-if="data.daily_topic">
          <div class="topic-quote">{{ data.daily_topic.text }}</div>
          <div class="row">
            <span class="tag">{{ data.daily_topic.scene_label }}</span>
            <button class="btn ghost small" :disabled="busy" @click="drawTopic">换一张</button>
            <button class="btn ghost small" :disabled="busy" @click="toggleFavorite">
              {{ data.daily_topic.favorite ? '★ 已收藏' : '☆ 收藏' }}
            </button>
          </div>
        </template>
        <div v-else class="empty">话题卡正在晾干墨迹。</div>
      </section>

      <section class="card fade-up">
        <div class="section-title">最近的手账 <span class="sub">NOTES</span></div>
        <template v-if="data.recent_diaries.length">
          <div v-for="d in data.recent_diaries" :key="d.id" class="recent-note">
            <div class="row small-text" style="justify-content: space-between">
              <span>{{ d.date_label }}</span>
              <span>{{ d.mood_emoji }} {{ d.mood_label }}</span>
            </div>
            <div style="font-family: var(--font-hand); font-size: 16px">
              {{ d.content || d.highlight || '这一天，只留下了一个心情。' }}
            </div>
          </div>
          <RouterLink class="btn ghost small" to="/journal">翻开完整手账</RouterLink>
        </template>
        <div v-else class="empty">还没有记录。今天的一句话，就可以是开始。</div>
      </section>
    </div>
  </template>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import { showToast } from '../store'

const moods = [
  { value: 1, label: '低落', emoji: '🌧️' },
  { value: 2, label: '疲惫', emoji: '🌫️' },
  { value: 3, label: '平静', emoji: '🍃' },
  { value: 4, label: '开心', emoji: '🌤️' },
  { value: 5, label: '超棒', emoji: '🌈' },
]

const loading = ref(true)
const saving = ref(false)
const diaries = ref([])
const summary = ref({ count: 0, average: 0, streak: 0, text: '' })
const tasks = ref([])
const progress = ref({ done: 0, total: 0 })
const form = ref({ mood: 4, content: '', highlight: '' })

const todayISO = (() => {
  const now = new Date()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${m}-${d}`
})()

const todayEntry = computed(() => diaries.value.find((d) => d.date === todayISO))

const stickerWall = computed(() =>
  tasks.value.filter((t) => t.completed).map((t) => ({ emoji: t.sticker_emoji, name: t.sticker_name }))
)

const percent = computed(() =>
  Math.round((progress.value.done / Math.max(1, progress.value.total)) * 100)
)

async function loadDiaries() {
  const res = await api.diaries()
  diaries.value = res.diaries
  summary.value = res.summary
  if (todayEntry.value) {
    form.value = {
      mood: todayEntry.value.mood,
      content: todayEntry.value.content,
      highlight: todayEntry.value.highlight,
    }
  }
}

async function loadTasks() {
  const res = await api.tasks()
  tasks.value = res.tasks
  progress.value = res.progress
}

async function load() {
  loading.value = true
  try {
    await Promise.all([loadDiaries(), loadTasks()])
  } catch (error) {
    showToast(error.message, '🌫️')
  } finally {
    loading.value = false
  }
}

async function saveDiary() {
  if (saving.value) return
  saving.value = true
  try {
    const res = await api.saveDiary({ ...form.value })
    showToast(res.created ? '写下今天的第一笔' : '今天的手账已经更新', '💌')
    await loadDiaries()
  } catch (error) {
    showToast(error.message, '🌫️')
  } finally {
    saving.value = false
  }
}

async function completeTask(task) {
  if (task.completed) return
  try {
    const res = await api.completeTask(task.id)
    showToast(`收到贴纸 · ${res.sticker.emoji} ${res.sticker.name}`, res.sticker.emoji)
    await loadTasks()
  } catch (error) {
    showToast(error.message, '🌫️')
  }
}

onMounted(load)
</script>

<template>
  <div class="page-head fade-up">
    <div>
      <div class="kicker">My little journal</div>
      <h1>我的心情手账</h1>
      <p>写下一句话就够。开心、紧张、说错话，都值得被记下来。</p>
    </div>
    <div class="row small-text">
      <span class="tag">连续记录 {{ summary.streak }} 天</span>
      <span class="tag">共 {{ summary.count }} 篇</span>
    </div>
  </div>

  <div v-if="loading" class="loading-line">正在摊开今天这一页……</div>

  <template v-else>
    <div class="journal-grid">
      <section class="card tape fade-up">
        <div class="section-title">今天的心情 <span class="sub">TODAY</span></div>
        <div class="mood-select">
          <button
            v-for="m in moods"
            :key="m.value"
            class="mood-btn"
            :class="{ active: form.mood === m.value }"
            @click="form.mood = m.value"
          >
            <span class="emoji">{{ m.emoji }}</span>
            <span class="label">{{ m.label }}</span>
          </button>
        </div>

        <div class="field" style="margin-top: 16px">
          <label>今天发生了什么</label>
          <textarea
            v-model="form.content"
            class="diary-input"
            maxlength="1000"
            placeholder="例如：今天主动和一个陌生人打了招呼！虽然有点紧张，但我做到了。"
          ></textarea>
        </div>

        <div class="field" style="margin-top: 14px">
          <label>今天的小高光（可选）</label>
          <input v-model="form.highlight" maxlength="160" placeholder="一句想留给以后的自己的话" />
        </div>

        <button class="btn block" style="margin-top: 16px" :disabled="saving" @click="saveDiary">
          {{ saving ? '正在写……' : todayEntry ? '更新今天的手账' : '写进今天的手账' }}
        </button>
        <p class="small-text" style="margin: 10px 0 0">
          同一天再次保存会覆盖更新。记录只保留在当前浏览器会话中。
        </p>
      </section>

      <div class="stack">
        <section class="card pink tilt-r fade-up">
          <div class="section-title">这一段时间 <span class="sub">SUMMARY</span></div>
          <div class="row" style="gap: 18px; margin-bottom: 8px">
            <div>
              <div class="kicker">平均心情</div>
              <div style="font-family: var(--font-hand); font-size: 30px">
                {{ summary.average || '—' }}<span class="small-text"> / 5</span>
              </div>
            </div>
            <div>
              <div class="kicker">连续记录</div>
              <div style="font-family: var(--font-hand); font-size: 30px">
                {{ summary.streak }}<span class="small-text"> 天</span>
              </div>
            </div>
          </div>
          <p class="small-text" style="margin: 0; line-height: 1.9">{{ summary.text }}</p>
        </section>

        <section class="card fade-up">
          <div class="section-title">社交成长计划 <span class="sub">GROW</span></div>
          <div class="row space-between small-text" style="margin-bottom: 6px">
            <span>已完成 {{ progress.done }} / {{ progress.total }}</span>
            <span>{{ percent }}%</span>
          </div>
          <div class="bar" style="margin-bottom: 14px">
            <span :style="{ width: percent + '%' }"></span>
          </div>

          <div class="growth-list">
            <div
              v-for="task in tasks"
              :key="task.id"
              class="growth-item"
              :class="{ done: task.completed }"
            >
              <div class="day-no">{{ task.completed ? '✓' : task.day_index }}</div>
              <div class="task-main">
                <div class="task-name">{{ task.title }}</div>
                <div class="task-hint">{{ task.hint }}</div>
              </div>
              <button
                v-if="!task.completed"
                class="btn ghost small"
                @click="completeTask(task)"
              >
                打卡
              </button>
              <span v-else class="tag">{{ task.sticker_emoji }} {{ task.sticker_name }}</span>
            </div>
          </div>

          <div class="section-title" style="margin-top: 22px; font-size: 19px">
            贴纸收藏册
          </div>
          <div v-if="stickerWall.length" class="sticker-wall">
            <div v-for="(s, i) in stickerWall" :key="i" class="sticker-badge">
              <span class="emoji">{{ s.emoji }}</span>
              <span class="nm">{{ s.name }}</span>
            </div>
          </div>
          <div v-else class="empty">完成第一个小任务，就会得到第一枚贴纸。</div>
        </section>
      </div>
    </div>

    <section class="card tape fade-up" style="margin-top: 22px">
      <div class="section-title">手账时间线 <span class="sub">TIMELINE</span></div>
      <div v-if="diaries.length">
        <article v-for="entry in diaries" :key="entry.id" class="entry">
          <div class="entry-head">
            <span class="entry-date">{{ entry.date_label }}</span>
            <span>{{ entry.mood_emoji }} {{ entry.mood_label }}</span>
          </div>
          <p v-if="entry.content" class="entry-text">{{ entry.content }}</p>
          <span v-if="entry.highlight" class="entry-highlight">✦ {{ entry.highlight }}</span>
        </article>
      </div>
      <div v-else class="empty">
        手账还是空白的。今天写下第一句，明天就有可以回看的东西了。
      </div>
    </section>
  </template>
</template>

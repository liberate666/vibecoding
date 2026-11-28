<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import { showToast } from '../store'

const tabs = [
  { key: 'draw', label: '话题抽卡' },
  { key: 'opening', label: '场景话术' },
  { key: 'simulation', label: '情景模拟' },
]
const activeTab = ref('draw')

/* ---------------- 话题抽卡 ---------------- */
const scenes = ref([])
const topics = ref([])
const drawScene = ref('')
const topic = ref(null)
const drawing = ref(false)

const favorites = computed(() => topics.value.filter((t) => t.favorite))

async function loadTopics() {
  try {
    const res = await api.topics()
    topics.value = res.topics
    scenes.value = res.scenes
  } catch (error) {
    showToast(error.message, '🌫️')
  }
}

async function drawTopic() {
  if (drawing.value) return
  drawing.value = true
  try {
    const res = await api.drawTopic(drawScene.value)
    topic.value = res.topic
  } catch (error) {
    showToast(error.message, '🌫️')
  } finally {
    drawing.value = false
  }
}

async function toggleFavorite(item) {
  if (!item) return
  try {
    const res = await api.favoriteTopic(item.id)
    item.favorite = res.favorite
    const inList = topics.value.find((t) => t.id === item.id)
    if (inList) inList.favorite = res.favorite
    showToast(res.favorite ? '收藏进话题抽屉啦' : '已取消收藏', res.favorite ? '💌' : '🍃')
  } catch (error) {
    showToast(error.message, '🌫️')
  }
}

function pickFavorite(item) {
  topic.value = { ...item }
  activeTab.value = 'draw'
}

/* ---------------- 场景话术 ---------------- */
const openingScenes = [
  { value: 'party', label: '第一次参加聚会' },
  { value: 'classmate', label: '和同学搭话' },
  { value: 'newfriend', label: '想认识新朋友' },
  { value: 'join', label: '加入别人的聊天' },
  { value: 'reply', label: '回复一条消息' },
]
const tones = [
  { value: 'natural', label: '自然一点' },
  { value: 'humor', label: '幽默一点' },
  { value: 'polite', label: '礼貌一点' },
]
const openingForm = ref({ scene: 'newfriend', tone: 'natural', name: '' })
const openingResult = ref(null)
const openingBusy = ref(false)

async function generateOpening() {
  if (openingBusy.value) return
  openingBusy.value = true
  try {
    openingResult.value = await api.opening({ ...openingForm.value })
  } catch (error) {
    showToast(error.message, '🌫️')
  } finally {
    openingBusy.value = false
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    showToast('已经抄进剪贴板', '📋')
  } catch {
    showToast('浏览器不允许复制，手动抄一下吧', '🖊️')
  }
}

/* ---------------- 情景模拟 ---------------- */
const simOpeners = {
  party: '嗨，你也是第一次来吗？我刚刚一个人站了好久，终于鼓起勇气过来搭话。',
  classmate: '同学你好，你也在等这节课的作业要求吗？我有点没听清。',
  newfriend: '嗨，我叫小夏。看你也在等咖啡，今天店里人好多。',
  join: '你们在聊那部新剧吗？我在旁边听了一会儿，好像挺有意思的。',
  reply: '好啊，周六下午我有空，地点你定？',
}
const simReplies = {
  party: [
    '哈哈我也是第一次来，本来还怕没人说话。你平时喜欢参加这种活动吗？',
    '是啊，感觉大家都挺友好的。你是一个人来的还是和朋友一起？',
  ],
  classmate: [
    '我也没太听清，好像是要交一份小组作业。你是哪个组的？',
    '太好了，那我们一起问老师吧。你之前上过这门课吗？',
  ],
  newfriend: [
    '真的吗？我排了半天队。你平时喝什么，有推荐吗？',
    '哈哈那我们算同好了。你经常来这家店吗？',
  ],
  join: [
    '当然可以！我们正说女主那段演技呢，你觉得怎么样？',
    '欢迎加入～你看过原著吗？我们正争这个呢。',
  ],
  reply: [
    '好呀，那周六见。你方便加个微信吗？到时候好联系。',
    '没问题，我订好位置发你。你吃辣吗？',
  ],
}

const simScene = ref('party')
const simMessages = ref([])
const simInput = ref('')
const simActive = ref(false)
const simTyping = ref(false)
const feedback = ref(null)
const feedbackBusy = ref(false)
const simBody = ref(null)
const userTurns = computed(() => simMessages.value.filter((m) => m.role === 'user').length)

function scrollSim() {
  requestAnimationFrame(() => {
    if (simBody.value) simBody.value.scrollTop = simBody.value.scrollHeight
  })
}

function startSim() {
  feedback.value = null
  simActive.value = true
  simMessages.value = [{ role: 'ai', content: simOpeners[simScene.value] }]
  simInput.value = ''
  scrollSim()
}

function changeSimScene() {
  simActive.value = false
  simMessages.value = []
  feedback.value = null
}

async function sendSim() {
  const content = simInput.value.trim()
  if (!content || simTyping.value) return
  simMessages.value.push({ role: 'user', content })
  simInput.value = ''
  simTyping.value = true
  scrollSim()

  const replyPool = simReplies[simScene.value] || simReplies.party
  const reply = replyPool[Math.min(userTurns.value - 1, replyPool.length - 1)]

  await new Promise((resolve) => setTimeout(resolve, 800))
  simTyping.value = false
  simMessages.value.push({ role: 'ai', content: reply })
  scrollSim()
}

async function finishSim() {
  if (!userTurns.value || feedbackBusy.value) return
  feedbackBusy.value = true
  try {
    feedback.value = await api.feedback(simMessages.value)
    showToast('点评写好啦，看看这一页', '📝')
  } catch (error) {
    showToast(error.message, '🌫️')
  } finally {
    feedbackBusy.value = false
  }
}

onMounted(loadTopics)
</script>

<template>
  <div class="page-head fade-up">
    <div>
      <div class="kicker">Ice-breaking lab</div>
      <h1>破冰实验室</h1>
      <p>抽一张话题、抄一句开场白，或者在模拟里先彩排一遍。说错了也没关系，这里没有观众。</p>
    </div>
  </div>

  <div class="tabs">
    <button
      v-for="tab in tabs"
      :key="tab.key"
      class="tab"
      :class="{ active: activeTab === tab.key }"
      @click="activeTab = tab.key"
    >
      {{ tab.label }}
    </button>
  </div>

  <!-- 话题抽卡 -->
  <template v-if="activeTab === 'draw'">
    <section class="card tape draw-stage fade-up">
      <div class="stamp">话题卡</div>
      <div v-if="topic">
        <div class="kicker">{{ topic.scene_label }}</div>
        <div class="topic-quote">{{ topic.text }}</div>
      </div>
      <div v-else class="empty" style="border: none; background: transparent">
        按一下「抽一张」，看看今天会遇见什么问题。
      </div>
    </section>

    <div class="draw-foot" style="margin: 16px 0 22px">
      <button class="btn" :disabled="drawing" @click="drawTopic">
        {{ topic ? '换一张' : '抽一张' }}
      </button>
      <button class="btn ghost" :disabled="!topic" @click="toggleFavorite(topic)">
        {{ topic?.favorite ? '★ 已收藏' : '☆ 收藏这张' }}
      </button>
    </div>

    <div class="row" style="margin-bottom: 20px">
      <button class="chip" :class="{ active: drawScene === '' }" @click="drawScene = ''">
        全部
      </button>
      <button
        v-for="s in scenes"
        :key="s.value"
        class="chip"
        :class="{ active: drawScene === s.value }"
        @click="drawScene = s.value"
      >
        {{ s.label }}
      </button>
    </div>

    <section class="card">
      <div class="section-title">我收藏的小纸条 <span class="sub">SAVED</span></div>
      <div v-if="favorites.length" class="row">
        <button v-for="f in favorites" :key="f.id" class="chip" @click="pickFavorite(f)">
          {{ f.text }}
        </button>
      </div>
      <div v-else class="empty">还没有收藏。遇到喜欢的话题，点一下「收藏这张」。</div>
    </section>
  </template>

  <!-- 场景话术 -->
  <template v-else-if="activeTab === 'opening'">
    <div class="scene-box fade-up">
      <section class="card tape">
        <div class="section-title">写一句能说出口的开场白 <span class="sub">SAY IT</span></div>
        <div class="form-grid">
          <div class="field">
            <label>场景</label>
            <select v-model="openingForm.scene">
              <option v-for="s in openingScenes" :key="s.value" :value="s.value">
                {{ s.label }}
              </option>
            </select>
          </div>
          <div class="field">
            <label>语气</label>
            <select v-model="openingForm.tone">
              <option v-for="t in tones" :key="t.value" :value="t.value">
                {{ t.label }}
              </option>
            </select>
          </div>
          <div class="field" style="grid-column: 1 / -1">
            <label>你的称呼（可选，留空就用「我」）</label>
            <input v-model="openingForm.name" maxlength="8" placeholder="例如：小林" />
          </div>
        </div>
        <button class="btn" style="margin-top: 16px" :disabled="openingBusy" @click="generateOpening">
          {{ openingBusy ? '正在写……' : '帮我写一句' }}
        </button>
      </section>

      <section class="card pink tilt-r">
        <div class="section-title">可以直接用的句子 <span class="sub">COPY</span></div>
        <template v-if="openingResult">
          <div class="row small-text" style="justify-content: space-between; margin-bottom: 10px">
            <span>{{ openingResult.scene_label }}</span>
            <button class="chip" @click="copyText(openingResult.lines.join('\n'))">复制全部</button>
          </div>
          <div class="result-lines">
            <div v-for="(line, index) in openingResult.lines" :key="index" class="result-line">
              <span class="idx">{{ index + 1 }}</span>
              <span>{{ line }}</span>
            </div>
          </div>
          <p class="small-text" style="margin: 14px 0 0; border-top: 1px dashed rgba(62,57,53,.28); padding-top: 10px">
            {{ openingResult.tip }}
          </p>
        </template>
        <div v-else class="empty">
          选好场景和语气，点左边的按钮。写出来的句子不用背，记住意思就好。
        </div>
      </section>
    </div>
  </template>

  <!-- 情景模拟 -->
  <template v-else>
    <div class="scene-box fade-up">
      <section class="card tape sim-panel">
        <div class="chat-head" style="background: transparent; border-bottom: 1.5px dashed rgba(62,57,53,.3); margin: -6px -6px 6px; padding: 8px 4px">
          <div class="who">
            <div class="avatar-circle" style="width: 36px; height: 36px; font-size: 18px">🌱</div>
            <span>模拟对象</span>
          </div>
          <select
            v-model="simScene"
            class="chip"
            style="padding: 5px 8px"
            @change="changeSimScene"
          >
            <option v-for="s in openingScenes" :key="s.value" :value="s.value">
              {{ s.label }}
            </option>
          </select>
        </div>

        <div ref="simBody" class="sim-body">
          <div v-if="!simActive" class="empty">
            选一个场景，点「开始模拟」。对方会先开口，你可以慢慢回。
          </div>
          <template v-else>
            <div
              v-for="(m, index) in simMessages"
              :key="index"
              class="msg"
              :class="{ user: m.role === 'user' }"
            >
              <div class="avatar">{{ m.role === 'user' ? '🖊️' : '🌱' }}</div>
              <div class="bubble-wrap">
                <span class="name">{{ m.role === 'user' ? '我' : '对方' }}</span>
                <div class="bubble">{{ m.content }}</div>
              </div>
            </div>
            <div v-if="simTyping" class="msg">
              <div class="avatar">🌱</div>
              <div class="bubble typing"><i></i><i></i><i></i></div>
            </div>
          </template>
        </div>

        <div v-if="simActive" class="sim-input">
          <input
            v-model="simInput"
            placeholder="用你自己的话回复……"
            maxlength="200"
            @keydown.enter.prevent="sendSim"
          />
          <button class="btn small" :disabled="!simInput.trim()" @click="sendSim">发送</button>
        </div>

        <div class="row" style="margin-top: 14px">
          <button v-if="!simActive" class="btn" @click="startSim">开始模拟</button>
          <template v-else>
            <button class="btn ghost small" @click="finishSim" :disabled="!userTurns || feedbackBusy">
              {{ feedbackBusy ? '正在写点评……' : '结束并看看反馈' }}
            </button>
            <button class="btn ghost small" @click="startSim">重新开始</button>
            <span class="small-text">已说 {{ userTurns }} 句</span>
          </template>
        </div>
      </section>

      <div class="stack">
        <section v-if="feedback" class="feedback-card">
          <div class="kicker">Gentle feedback</div>
          <div class="score-line" style="margin: 6px 0 2px">
            <span v-for="n in 5" :key="n" :class="{ off: n > feedback.score }">★</span>
          </div>
          <div style="font-family: var(--font-hand); font-size: 22px">{{ feedback.title }}</div>
          <ul>
            <li v-for="(c, i) in feedback.comments" :key="i">{{ c }}</li>
          </ul>
          <div class="row" style="margin-top: 14px">
            <span class="tag">{{ feedback.sticker.emoji }} {{ feedback.sticker.name }}</span>
          </div>
        </section>

        <section v-else class="card sage">
          <div class="section-title">点评会说什么 <span class="sub">NOTE</span></div>
          <p class="small-text" style="line-height: 1.9; margin: 0">
            结束模拟后，会从「有没有主动说」「有没有提问」「有没有分享自己」几个角度给你温和的反馈。
            不打分排名，只告诉你下次可以试什么。
          </p>
        </section>
      </div>
    </div>
  </template>
</template>

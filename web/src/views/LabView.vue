<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { api } from '../api';
import { store } from '../store';
import { sceneEmoji, sceneLabels } from '../labels';

const state = computed(() => store.state);
const tab = ref('topics');

const toast = ref('');
let toastTimer = null;

function showToast(text) {
  toast.value = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.value = ''), 2400);
}

onUnmounted(() => clearTimeout(toastTimer));

/* ---------- 话题抽卡 ---------- */
const topicScene = ref('');
const topic = ref(null);
const topicBusy = ref(false);

const favorited = computed(
  () => !!topic.value && state.value.user.favoriteTopics.includes(topic.value.id)
);

const favoriteTopics = computed(() =>
  state.value.topics.filter((t) => state.value.user.favoriteTopics.includes(t.id))
);

async function drawTopic() {
  if (topicBusy.value) return;
  topicBusy.value = true;
  try {
    const res = await api.randomTopic(topicScene.value);
    topic.value = res.topic;
  } catch (err) {
    showToast(err.message);
  } finally {
    topicBusy.value = false;
  }
}

async function changeScene(scene) {
  topicScene.value = scene;
  await drawTopic();
}

async function toggleFavorite() {
  if (!topic.value) return;
  try {
    const added = await store.toggleFavorite(topic.value.id);
    showToast(added ? '已收进收藏夹 📌' : '已从收藏夹取出');
  } catch (err) {
    showToast(err.message);
  }
}

/* ---------- 开场白话术 ---------- */
const openerScene = ref('greeting');
const tone = ref('natural');
const lines = ref([]);
const openerBusy = ref(false);

async function generateOpeners() {
  if (openerBusy.value) return;
  openerBusy.value = true;
  try {
    const res = await api.openers(openerScene.value, tone.value);
    lines.value = res.lines;
  } catch (err) {
    showToast(err.message);
  } finally {
    openerBusy.value = false;
  }
}

async function copyLine(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('已复制，去用用看吧');
  } catch {
    showToast('复制失败，可以手动选中这段文字');
  }
}

/* ---------- 情景模拟 ---------- */
const active = ref(null);
const rpMessages = ref([]);
const turn = ref(0);
const rpInput = ref('');
const rpSending = ref(false);
const finished = ref(false);
const feedback = ref(null);
const rpWindow = ref(null);

function partnerName(scenario) {
  return scenario?.partner?.split(' ')[0] || '对方';
}

function startScenario(scenario) {
  active.value = scenario;
  rpMessages.value = [{ role: 'partner', text: scenario.opening, at: Date.now() }];
  turn.value = 0;
  rpInput.value = '';
  finished.value = false;
  feedback.value = null;
  scrollRp();
}

async function scrollRp() {
  await new Promise((resolve) => setTimeout(resolve, 30));
  if (rpWindow.value) rpWindow.value.scrollTop = rpWindow.value.scrollHeight;
}

async function sendRoleplay() {
  const text = rpInput.value.trim();
  if (!text || rpSending.value || finished.value || !active.value) return;

  rpMessages.value.push({ role: 'user', text, at: Date.now() });
  rpInput.value = '';
  rpSending.value = true;
  scrollRp();

  try {
    const res = await api.roleplayReply(active.value.id, turn.value, text);
    rpMessages.value.push({ role: 'partner', text: res.text, at: Date.now() });
    turn.value += 1;
  } catch (err) {
    showToast(err.message);
  } finally {
    rpSending.value = false;
    scrollRp();
  }
}

function onRpKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    sendRoleplay();
  }
}

async function finishRoleplay() {
  if (!active.value) return;
  const userMessages = rpMessages.value.filter((m) => m.role === 'user').map((m) => m.text);
  if (!userMessages.length) {
    showToast('先聊上一两句，再看反馈会更有用');
    return;
  }

  try {
    const res = await api.roleplayFeedback(active.value.id, userMessages);
    feedback.value = res.feedback;
    finished.value = true;
    store.state.user.stickers = res.stickers;
    await store.refreshReview();
    showToast(`获得徽章 ${res.feedback.badge.emoji} ${res.feedback.badge.label}`);
  } catch (err) {
    showToast(err.message);
  }
}

function resetRoleplay() {
  if (active.value) startScenario(active.value);
}

function backToScenarios() {
  active.value = null;
  feedback.value = null;
  rpMessages.value = [];
}

onMounted(() => {
  drawTopic();
  generateOpeners();
});
</script>

<template>
  <div>
    <header class="page-head">
      <div>
        <h1>破冰实验室</h1>
        <p>不知道怎么开口的时候，来这里抽一张话题、借一句话术，或者先和 AI 练一遍。</p>
      </div>
    </header>

    <div class="tabs">
      <button class="tab" :class="{ 'is-active': tab === 'topics' }" @click="tab = 'topics'">
        🎴 话题抽卡
      </button>
      <button class="tab" :class="{ 'is-active': tab === 'openers' }" @click="tab = 'openers'">
        💬 开场白话术
      </button>
      <button class="tab" :class="{ 'is-active': tab === 'roleplay' }" @click="tab = 'roleplay'">
        🎭 社交情景模拟
      </button>
    </div>

    <!-- 话题抽卡 -->
    <div v-if="tab === 'topics'" class="lab-panel">
      <div class="filter-row">
        <button
          class="chip"
          :class="{ 'is-active': topicScene === '' }"
          @click="changeScene('')"
        >
          全部
        </button>
        <button
          v-for="(label, key) in sceneLabels"
          :key="key"
          class="chip"
          :class="{ 'is-active': topicScene === key }"
          @click="changeScene(key)"
        >
          {{ sceneEmoji[key] }} {{ label }}
        </button>
      </div>

      <article v-if="topic" class="paper-card topic-card">
        <span class="topic-card__pin">🎴</span>
        <p class="topic-card__quote">{{ topic.text }}</p>
        <p class="topic-card__meta">场景：{{ sceneEmoji[topic.scene] }} {{ sceneLabels[topic.scene] }}</p>
        <div class="topic-card__actions">
          <button class="btn" :disabled="topicBusy" @click="drawTopic">
            {{ topicBusy ? '抽卡中…' : '换一张' }}
          </button>
          <button class="btn btn--ghost" @click="toggleFavorite">
            {{ favorited ? '已收藏 ♥' : '收藏这张' }}
          </button>
        </div>
      </article>

      <article v-if="favoriteTopics.length" class="paper-card">
        <div class="section-head">
          <h2 style="font-size: 19px">我的收藏</h2>
          <span class="section-head__hint">{{ favoriteTopics.length }} 张</span>
        </div>
        <ul class="mini-list">
          <li v-for="item in favoriteTopics" :key="item.id" class="mini-list__item">
            <span class="mini-list__emoji">{{ sceneEmoji[item.scene] }}</span>
            <div class="mini-list__main">
              <p class="mini-list__text" style="white-space: normal">{{ item.text }}</p>
            </div>
          </li>
        </ul>
      </article>
    </div>

    <!-- 开场白话术 -->
    <div v-else-if="tab === 'openers'" class="lab-panel">
      <article class="paper-card">
        <div class="opener-controls">
          <div>
            <span class="opener-group__label">场景</span>
            <div class="filter-row">
              <button
                v-for="scene in state.openerScenes"
                :key="scene.key"
                class="chip"
                :class="{ 'is-active': openerScene === scene.key }"
                @click="openerScene = scene.key"
              >
                {{ scene.label }}
              </button>
            </div>
            <p class="form-hint" style="margin-top: 8px">
              {{ state.openerScenes.find((s) => s.key === openerScene)?.hint }}
            </p>
          </div>

          <div>
            <span class="opener-group__label">语气</span>
            <div class="filter-row">
              <button
                v-for="(label, key) in state.toneLabels"
                :key="key"
                class="chip"
                :class="{ 'is-active': tone === key }"
                @click="tone = key"
              >
                {{ label }}
              </button>
            </div>
          </div>
        </div>

        <div class="form-actions" style="margin-top: 18px">
          <span class="form-hint">生成 3 句可以直接参考的话，记得换成自己的语气。</span>
          <button class="btn" :disabled="openerBusy" @click="generateOpeners">
            {{ openerBusy ? '正在想…' : '生成话术' }}
          </button>
        </div>
      </article>

      <div v-if="lines.length" class="opener-lines">
        <div v-for="(line, index) in lines" :key="index" class="opener-line">
          <p class="opener-line__text">{{ line }}</p>
          <button class="opener-line__copy" @click="copyLine(line)">复制</button>
        </div>
      </div>

      <div v-else class="empty-note">选好场景和语气，点一下「生成话术」。换个说法也可以多试几次。</div>
    </div>

    <!-- 情景模拟 -->
    <div v-else class="lab-panel">
      <template v-if="!active">
        <div class="empty-note" style="background: rgba(200, 213, 192, 0.16)">
          选一个场景，AI 会扮演对方和你聊几句。结束后会给你一些温和、具体的小建议。
        </div>
        <div class="scenario-grid">
          <button
            v-for="scenario in state.scenarios"
            :key="scenario.id"
            class="scenario-card"
            @click="startScenario(scenario)"
          >
            <span class="scenario-card__title">{{ scenario.title }}</span>
            <span class="scenario-card__desc">{{ scenario.desc }}</span>
            <span class="scenario-card__partner">对方：{{ scenario.partner }}</span>
          </button>
        </div>
      </template>

      <template v-else>
        <article class="paper-card">
          <div class="roleplay__head">
            <div>
              <p class="roleplay__title">{{ active.title }}</p>
              <p class="form-hint">{{ active.desc }}</p>
            </div>
            <button class="btn btn--small btn--ghost" style="margin-left: auto" @click="backToScenarios">
              ← 换个场景
            </button>
          </div>
          <ul class="roleplay__tips">
            <li v-for="tip in active.tips" :key="tip">{{ tip }}</li>
          </ul>
        </article>

        <div ref="rpWindow" class="chat-window" :style="{ '--accent': active.color }">
          <div
            v-for="(message, index) in rpMessages"
            :key="index"
            class="bubble"
            :class="{ 'bubble--user': message.role === 'user' }"
          >
            <span v-if="message.role !== 'user'" class="bubble__avatar">🙂</span>
            <div class="bubble__body">
              <div class="bubble__text">{{ message.text }}</div>
            </div>
          </div>

          <div v-if="rpSending" class="bubble">
            <span class="bubble__avatar">🙂</span>
            <div class="bubble__body">
              <div class="bubble__text typing"><i></i><i></i><i></i></div>
            </div>
          </div>
        </div>

        <div v-if="!finished" class="chat-input">
          <textarea
            v-model="rpInput"
            rows="1"
            :placeholder="`回复${partnerName(active)}…（Enter 发送）`"
            @keydown="onRpKeydown"
          ></textarea>
          <button class="btn btn--small" :disabled="rpSending || !rpInput.trim()" @click="sendRoleplay">
            说出这句
          </button>
        </div>

        <div v-if="!finished" class="roleplay__actions">
          <button class="btn btn--ghost" @click="finishRoleplay">结束模拟，看看反馈</button>
          <span class="form-hint">聊 2-3 轮再结束，反馈会更具体。</span>
        </div>

        <article v-if="finished && feedback" class="paper-card feedback">
          <span class="feedback__badge">{{ feedback.badge.emoji }} {{ feedback.badge.label }}</span>
          <h3>这次做得不错的地方</h3>
          <ul>
            <li v-for="item in feedback.highlights" :key="item">{{ item }}</li>
          </ul>
          <h3>下次可以试试</h3>
          <ul>
            <li v-for="item in feedback.suggestions" :key="item">{{ item }}</li>
          </ul>
          <p class="feedback__closing">{{ feedback.closing }}</p>
          <div class="roleplay__actions" style="margin-top: 16px">
            <button class="btn btn--small" @click="resetRoleplay">再练一次</button>
            <button class="btn btn--small btn--ghost" @click="backToScenarios">试试别的场景</button>
          </div>
        </article>
      </template>
    </div>

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>
  </div>
</template>

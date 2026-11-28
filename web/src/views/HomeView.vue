<script setup>
import { computed, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api';
import { store } from '../store';
import CharacterCard from '../components/CharacterCard.vue';
import MoodPicker from '../components/MoodPicker.vue';

const router = useRouter();
const state = computed(() => store.state);

const greeting = computed(() => {
  const hour = new Date().getHours();
  if (hour < 6) return '夜深了，还没睡吗？';
  if (hour < 11) return '早上好，今天也慢慢来。';
  if (hour < 14) return '中午好，先给自己倒杯水吧。';
  if (hour < 18) return '下午好，今天过得还顺利吗？';
  return '晚上好，今天辛苦了。';
});

const topic = ref(store.state?.dayTopic || null);
const topicBusy = ref(false);
const missionBusy = ref(false);
const moodBusy = ref(false);
const toast = ref('');
let toastTimer = null;

function showToast(text) {
  toast.value = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.value = ''), 2600);
}

onUnmounted(() => clearTimeout(toastTimer));

const favorite = computed(() =>
  topic.value ? state.value.user.favoriteTopics.includes(topic.value.id) : false
);

const recommended = computed(() => state.value.characters.slice(0, 4));

const recentChats = computed(() =>
  state.value.chats
    .slice(0, 3)
    .map((chat) => ({
      ...chat,
      character: state.value.characters.find((c) => c.id === chat.characterId),
    }))
    .filter((chat) => chat.character)
);

const missionSticker = computed(() => state.value.todayMission?.sticker || null);

async function switchTopic() {
  if (topicBusy.value) return;
  topicBusy.value = true;
  try {
    const res = await api.randomTopic();
    topic.value = res.topic;
  } catch (err) {
    showToast(err.message);
  } finally {
    topicBusy.value = false;
  }
}

async function toggleFavorite() {
  if (!topic.value) return;
  try {
    const added = await store.toggleFavorite(topic.value.id);
    showToast(added ? '已收进你的收藏夹 📌' : '已从收藏夹取出');
  } catch (err) {
    showToast(err.message);
  }
}

async function completeMission() {
  const mission = state.value.todayMission;
  if (!mission || missionBusy.value) return;
  missionBusy.value = true;
  try {
    await store.completeMission(mission.id);
    showToast(`获得贴纸 ${mission.sticker.emoji} ${mission.sticker.label}`);
  } catch (err) {
    showToast(err.message);
  } finally {
    missionBusy.value = false;
  }
}

async function pickMood(key) {
  if (moodBusy.value) return;
  moodBusy.value = true;
  try {
    const mood = store.moodOf(key);
    await store.setMood(key);
    showToast(`今天的心情：${mood.emoji} ${mood.label}`);
  } catch (err) {
    showToast(err.message);
  } finally {
    moodBusy.value = false;
  }
}

function openChat(id) {
  router.push(`/chat/${id}`);
}

function openMission() {
  router.push('/journal');
}

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}
</script>

<template>
  <div>
    <section class="hero">
      <span class="hero__doodle hero__doodle--a">✏️</span>
      <span class="hero__doodle hero__doodle--b">🌿</span>
      <span class="hero__doodle hero__doodle--c">✉️</span>

      <span class="hero__hi">{{ greeting }}</span>
      <h1>Hey，今天也要<em>勇敢一点</em>！</h1>
      <p class="hero__sub">每一次对话，都是新的故事。挑一位 AI 朋友，或抽一张破冰卡，从一句很小的话开始。</p>

      <div class="hero__actions">
        <button class="btn" @click="openMission">开始今天的社交探索</button>
        <router-link to="/lab" class="btn btn--ghost">先去破冰实验室看看</router-link>
      </div>
    </section>

    <section class="home-grid">
      <article class="paper-card task-card">
        <span class="task-card__label">📮 今日社交任务</span>
        <template v-if="missionSticker">
          <div class="task-card__body">
            <span class="task-card__sticker">{{ missionSticker.emoji }}</span>
            <div>
              <h3 class="task-card__title">{{ state.todayMission.title }}</h3>
              <p class="task-card__desc">{{ state.todayMission.desc }}</p>
            </div>
          </div>
          <div class="task-card__foot">
            <span class="form-hint">完成它，就能收集一枚新贴纸</span>
            <button class="btn btn--small btn--sage" :disabled="missionBusy" @click="completeMission">
              {{ missionBusy ? '记录中…' : '我做到了' }}
            </button>
          </div>
        </template>
        <template v-else>
          <div class="task-card__body">
            <span class="task-card__sticker">🏅</span>
            <div>
              <h3 class="task-card__title">今天的任务都完成啦</h3>
              <p class="task-card__desc">去成长日历看看，你已经走了很远。</p>
            </div>
          </div>
          <div class="task-card__foot">
            <span class="task-card__done">成长任务全部打卡完成</span>
            <button class="btn btn--small btn--ghost" @click="openMission">查看成长记录</button>
          </div>
        </template>
      </article>

      <article class="paper-card mood-card">
        <span class="mood-card__label">🌤 今日心情打卡</span>
        <div v-if="state.todayMood" class="mood-card__current">
          <span>{{ store.moodOf(state.todayMood.key)?.emoji }}</span>
          <span>今天是「{{ store.moodOf(state.todayMood.key)?.label }}」</span>
        </div>
        <p v-else class="form-hint">现在的心情是？点一个就好，不用想太久。</p>
        <MoodPicker
          :moods="state.moods"
          :model-value="state.todayMood?.key || ''"
          size="small"
          @select="pickMood"
        />
      </article>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>遇见你的 AI 朋友</h2>
        <router-link to="/friends" class="section-head__link">看看全部朋友</router-link>
      </div>
      <div class="character-grid">
        <CharacterCard
          v-for="character in recommended"
          :key="character.id"
          :character="character"
          @select="openChat"
        />
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>今日破冰话题</h2>
        <span class="section-head__hint">抽到喜欢的，就收进收藏夹</span>
      </div>
      <article v-if="topic" class="paper-card topic-card">
        <span class="topic-card__pin">📌</span>
        <p class="topic-card__quote">{{ topic.text }}</p>
        <p class="topic-card__meta">适合场景：{{ { icebreak: '初次见面', friends: '朋友聊天', hobby: '兴趣爱好', fun: '轻松趣味' }[topic.scene] }}</p>
        <div class="topic-card__actions">
          <button class="btn btn--small" :disabled="topicBusy" @click="switchTopic">
            {{ topicBusy ? '抽卡中…' : '换一张' }}
          </button>
          <button class="btn btn--small btn--ghost" @click="toggleFavorite">
            {{ favorite ? '已收藏 ♥' : '收藏这张' }}
          </button>
          <router-link to="/lab" class="btn btn--small btn--ghost">去实验室练习</router-link>
        </div>
      </article>
    </section>

    <section class="section bottom-grid">
      <article class="paper-card">
        <div class="section-head">
          <h2 style="font-size: 20px">最近聊天记录</h2>
          <router-link to="/friends" class="section-head__link">找朋友聊天</router-link>
        </div>
        <ul class="mini-list">
          <li v-for="chat in recentChats" :key="chat.characterId" class="mini-list__item">
            <span class="mini-list__emoji">{{ chat.character.emoji }}</span>
            <div class="mini-list__main">
              <p class="mini-list__title">{{ chat.character.name }}</p>
              <p class="mini-list__text">{{ chat.last.text }}</p>
            </div>
            <span class="form-hint">{{ formatTime(chat.last.at) }}</span>
          </li>
          <li v-if="!recentChats.length" class="mini-list__empty">
            还没有聊天记录。选一位 AI 朋友，从「你好」开始吧。
          </li>
        </ul>
      </article>

      <article class="paper-card review-card">
        <div class="section-head">
          <h2 style="font-size: 20px">本周成长回顾</h2>
          <router-link to="/journal" class="section-head__link">去写日记</router-link>
        </div>
        <div class="review-card__stats">
          <div class="review-card__stat">
            <strong>{{ state.weeklyReview.entryCount }}</strong>
            <span>篇心情记录</span>
          </div>
          <div class="review-card__stat">
            <strong>{{ state.weeklyReview.stickerCount }}</strong>
            <span>枚新贴纸</span>
          </div>
          <div class="review-card__stat">
            <strong>{{ state.user.completedMissions.length }}</strong>
            <span>个任务完成</span>
          </div>
        </div>
        <p class="review-card__message">{{ state.weeklyReview.message }}</p>
      </article>
    </section>

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>
  </div>
</template>

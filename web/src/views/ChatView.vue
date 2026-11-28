<script setup>
import { computed, nextTick, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api';
import { store } from '../store';
import { useVoice } from '../useVoice';

const route = useRoute();
const router = useRouter();

const character = computed(() => store.character(route.params.id));
const messages = ref([]);
const suggestions = ref([]);
const input = ref('');
const loading = ref(true);
const sending = ref(false);
const errorText = ref('');
const chatWindow = ref(null);
let errorTimer = null;

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

async function scrollToBottom() {
  await nextTick();
  if (chatWindow.value) {
    chatWindow.value.scrollTop = chatWindow.value.scrollHeight;
  }
}

async function loadChat(id) {
  if (!character.value) {
    router.replace('/friends');
    return;
  }
  loading.value = true;
  errorText.value = '';
  try {
    const res = await api.getChat(id);
    messages.value = res.messages;
    suggestions.value = character.value.suggestions;
    await scrollToBottom();
  } catch (err) {
    errorText.value = err.message;
  } finally {
    loading.value = false;
  }
}

watch(
  () => route.params.id,
  (id) => {
    if (id) loadChat(id);
  },
  { immediate: true }
);

onUnmounted(() => clearTimeout(errorTimer));

async function send(text) {
  const message = (text ?? input.value).trim();
  if (!message || sending.value || !character.value) return;

  cancelSpeech();
  const id = character.value.id;
  const local = {
    id: `local-${Date.now()}`,
    role: 'user',
    text: message,
    at: new Date().toISOString(),
  };
  messages.value.push(local);
  input.value = '';
  sending.value = true;
  errorText.value = '';
  await scrollToBottom();

  try {
    const res = await api.sendMessage(id, message);
    messages.value = res.messages;
    suggestions.value = res.suggestions;
    if (autoRead.value && res.reply?.text) speakReply(res.reply.text);
    if (res.source === 'mock' && store.state.llmEnabled) {
      errorText.value = '大模型暂时不可用，已切换为模拟回复';
      clearTimeout(errorTimer);
      errorTimer = setTimeout(() => (errorText.value = ''), 3200);
    }
  } catch (err) {
    messages.value = messages.value.filter((m) => m.id !== local.id);
    errorText.value = err.message;
    clearTimeout(errorTimer);
    errorTimer = setTimeout(() => (errorText.value = ''), 3200);
  } finally {
    sending.value = false;
    await scrollToBottom();
  }
}

const autoRead = ref(localStorage.getItem('btl-auto-read') !== '0');
const autoSend = ref(localStorage.getItem('btl-auto-send') === '1');

const voice = useVoice({
  getCharacterId: () => route.params.id,
  onInterim(text) {
    input.value = text;
  },
  onFinal(text, manual) {
    input.value = text;
    if (!manual && autoSend.value && text.trim() && !sending.value) send(text);
  },
});

const {
  supported: micSupported,
  listening: micListening,
  speaking: voiceSpeaking,
  error: voiceError,
  toggle: toggleMic,
  stop: stopMic,
  speak: speakReply,
  cancelSpeech,
} = voice;

watch(autoRead, (value) => localStorage.setItem('btl-auto-read', value ? '1' : '0'));
watch(autoSend, (value) => localStorage.setItem('btl-auto-send', value ? '1' : '0'));

function toggleAutoRead() {
  autoRead.value = !autoRead.value;
  if (!autoRead.value) cancelSpeech();
}

function onKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    send();
  }
}

async function clearChat() {
  if (!character.value) return;
  if (!window.confirm(`确定要清空和「${character.value.name}」的聊天记录吗？`)) return;
  stopMic();
  cancelSpeech();
  try {
    await api.clearChat(character.value.id);
    messages.value = [];
    suggestions.value = character.value.suggestions;
  } catch (err) {
    errorText.value = err.message;
  }
}
</script>

<template>
  <div v-if="character" class="chat-page">
    <div class="chat-head paper-card" :style="{ '--accent': character.color }">
      <span class="chat-head__avatar">{{ character.emoji }}</span>
      <div class="chat-head__main">
        <p class="chat-head__name">{{ character.name }}</p>
        <p class="chat-head__desc">
          {{ character.type }} · {{ character.role }} · AI 角色 ·
          {{ store.state.llmEnabled ? '大模型' : '模拟对话' }}
        </p>
      </div>
      <div class="chat-head__actions">
        <router-link to="/friends" class="btn btn--small btn--ghost">← 朋友列表</router-link>
        <button class="btn btn--small btn--ghost" @click="clearChat">清空</button>
      </div>
    </div>

    <div ref="chatWindow" class="chat-window" :style="{ '--accent': character.color }">
      <div v-if="loading" class="chat-empty">
        <p>正在铺开信纸…</p>
      </div>

      <div v-else-if="!messages.length" class="chat-empty">
        <div>
          <div class="chat-empty__emoji">{{ character.emoji }}</div>
          <p>{{ character.greeting }}</p>
          <p class="muted" style="margin-top: 10px">这里没有标准答案，想到什么就说什么。</p>
        </div>
      </div>

      <template v-else>
        <div
          v-for="message in messages"
          :key="message.id"
          class="bubble"
          :class="{ 'bubble--user': message.role === 'user' }"
        >
          <span v-if="message.role !== 'user'" class="bubble__avatar">{{ character.emoji }}</span>
          <div class="bubble__body">
            <div class="bubble__text">{{ message.text }}</div>
            <div class="bubble__time">{{ formatTime(message.at) }}</div>
          </div>
        </div>
      </template>

      <div v-if="sending" class="bubble">
        <span class="bubble__avatar">{{ character.emoji }}</span>
        <div class="bubble__body">
          <div class="bubble__text typing" aria-label="对方正在输入">
            <i></i><i></i><i></i>
          </div>
        </div>
      </div>
    </div>

    <p v-if="errorText" class="form-hint" style="margin-top: 8px; color: #b4553f">{{ errorText }}</p>

    <div v-if="suggestions.length" class="chat-suggestions">
      <button
        v-for="suggestion in suggestions"
        :key="suggestion"
        type="button"
        class="chip"
        :disabled="sending"
        @click="send(suggestion)"
      >
        {{ suggestion }}
      </button>
    </div>

    <div class="voice-bar">
      <button
        type="button"
        class="chip"
        :class="{ 'is-active': autoSend }"
        :disabled="!micSupported"
        @click="autoSend = !autoSend"
      >
        ⚡ 说完自动发送
      </button>
      <button type="button" class="chip" :class="{ 'is-active': autoRead }" @click="toggleAutoRead">
        {{ autoRead ? '🔊 自动朗读' : '🔇 已静音' }}
      </button>
      <span v-if="micListening" class="voice-status">正在听，说完停顿一下…</span>
      <span v-else-if="voiceSpeaking" class="voice-status">正在朗读回复…</span>
      <span v-else-if="voiceError" class="voice-status voice-status--error">{{ voiceError }}</span>
      <span v-else-if="!micSupported" class="voice-status">当前浏览器不支持语音输入，请使用 Chrome / Edge</span>
    </div>

    <div class="chat-input">
      <button
        type="button"
        class="chat-input__mic"
        :class="{ 'is-listening': micListening }"
        :disabled="!micSupported || sending"
        :title="micSupported ? (micListening ? '停止语音输入' : '语音输入') : '当前浏览器不支持语音识别'"
        @click="toggleMic"
      >
        🎤
      </button>
      <textarea
        v-model="input"
        rows="1"
        :placeholder="`和${character.name}说点什么…（Enter 发送，🎤 语音输入）`"
        @keydown="onKeydown"
      ></textarea>
      <button class="btn btn--small" :disabled="sending || !input.trim()" @click="send()">寄出</button>
    </div>
  </div>

  <div v-else class="empty-note" style="margin-top: 60px">
    没有找到这位朋友，<router-link to="/friends" class="section-head__link">回到朋友列表</router-link>
  </div>
</template>

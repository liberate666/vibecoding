<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api'
import { showToast } from '../store'
import { useVoice } from '../useVoice'

const route = useRoute()
const loading = ref(true)
const character = ref(null)
const messages = ref([])
const suggestions = ref([])
const input = ref('')
const sending = ref(false)
const typing = ref(false)
const chatBody = ref(null)
const aiStatus = ref({ configured: false, provider: 'DeepSeek', model: '' })

const voice = useVoice({ onFinalText: (text) => handleVoiceFinal(text) })
const { sttSupported, listening, playing, interim, voiceError, autoSend } = voice

watch(interim, (value) => {
  if (listening.value) input.value = value
})

function handleVoiceFinal(text) {
  input.value = text
  if (voice.autoSend.value) {
    send(text)
  }
}

function scrollToBottom() {
  nextTick(() => {
    if (chatBody.value) {
      chatBody.value.scrollTop = chatBody.value.scrollHeight
    }
  })
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

onMounted(async () => {
  try {
    const res = await api.chatHistory(route.params.id)
    character.value = res.character
    messages.value = res.messages.length
      ? res.messages
      : [{ id: 'greeting', role: 'ai', content: res.character.greeting }]
    suggestions.value = res.suggestions
    scrollToBottom()
  } catch (error) {
    showToast(error.message, '🌫️')
  } finally {
    loading.value = false
  }

  try {
    aiStatus.value = await api.aiStatus()
  } catch {
    aiStatus.value = { configured: false, provider: 'DeepSeek', model: '' }
  }
})

onBeforeUnmount(() => {
  voice.stopListening()
  voice.stopAudio()
})

async function send(text) {
  const content = (text ?? input.value).trim()
  if (!content || sending.value) return

  if (listening.value) voice.stopListening()
  voice.stopAudio()

  messages.value.push({ role: 'user', content })
  input.value = ''
  sending.value = true
  typing.value = true
  scrollToBottom()

  try {
    const [res] = await Promise.all([api.sendChat(route.params.id, content), sleep(750)])
    typing.value = false
    messages.value.push(res.reply)
    suggestions.value = res.suggestions
    scrollToBottom()
    voice.playVoice(res.reply.content, character.value.name)
  } catch (error) {
    typing.value = false
    showToast(error.message, '🌫️')
  } finally {
    sending.value = false
  }
}

function onEnter(event) {
  if (event.isComposing) return
  send()
}
</script>

<template>
  <div v-if="loading" class="loading-line">正在打开聊天的那一页……</div>

  <div v-else-if="character" class="chat-layout fade-up">
    <aside class="card chat-side tape">
      <div class="avatar-circle" :style="{ background: character.color }">{{ character.avatar }}</div>
      <h2>{{ character.name }}</h2>
      <div class="role-line">{{ character.role }}</div>
      <div class="quote">「{{ character.tagline }}」</div>
      <div class="traits">
        <span v-for="t in character.traits" :key="t" class="tag">{{ t }}</span>
      </div>
      <p class="small-text" style="margin-top: 16px; line-height: 1.8">
        {{ character.description }}
      </p>
      <p class="small-text engine-note">
        <template v-if="aiStatus.configured">
          已接入 {{ aiStatus.provider }} 大模型（{{ aiStatus.model }}），回复由模型实时生成。
        </template>
        <template v-else>
          当前为本地模拟回复。在 backend/.env 配置 LLM_API_KEY 后会自动切换到 DeepSeek。
        </template>
        <br />
        <template v-if="aiStatus.tts">
          AI 回复会同时用温柔的声音念出。
        </template>
        <template v-else>
          语音合成暂不可用，将回退到浏览器自带音色。
        </template>
      </p>
      <p class="small-text" style="margin-top: 10px">
        这是一个虚拟角色，对话只保存在当前浏览器会话中。
      </p>
    </aside>

    <section class="card chat-panel">
      <div class="chat-head">
        <div class="who">
          <div class="avatar-circle" :style="{ background: character.color }">
            {{ character.avatar }}
          </div>
          <span>{{ character.name }} · {{ character.role }}</span>
        </div>
        <div class="voice-tools">
          <span class="engine-badge" :class="{ off: !aiStatus.configured }">
            {{ aiStatus.configured ? aiStatus.provider : '本地模拟' }}
          </span>
          <span v-if="playing" class="voice-playing">正在说话</span>
          <button
            class="voice-toggle"
            :class="{ active: autoSend }"
            :disabled="!sttSupported"
            title="说完后自动发送"
            @click="voice.toggleAutoSend"
          >
            ⚡ 自动发送
          </button>
        </div>
      </div>

      <div ref="chatBody" class="chat-body">
        <div
          v-for="(message, index) in messages"
          :key="message.id || `local-${index}`"
          class="msg"
          :class="{ user: message.role === 'user' }"
        >
          <div class="avatar">{{ message.role === 'user' ? '🖊️' : character.avatar }}</div>
          <div class="bubble-wrap">
            <span class="name">{{ message.role === 'user' ? '我' : character.name }}</span>
            <div class="bubble">{{ message.content }}</div>
          </div>
        </div>

        <div v-if="typing" class="msg">
          <div class="avatar">{{ character.avatar }}</div>
          <div class="bubble typing"><i></i><i></i><i></i></div>
        </div>
      </div>

      <div class="chat-composer">
        <div v-if="listening" class="listen-hint">
          <span class="pulse-dot"></span>
          正在听你说…… {{ autoSend ? '说完会自动寄出' : '说完后点「寄出」' }}
        </div>
        <div v-if="voiceError" class="voice-error">
          {{ voiceError }}
          <button class="link-btn" @click="voice.clearError">知道了</button>
        </div>

        <div class="suggest-row">
          <button
            v-for="s in suggestions"
            :key="s"
            class="chip"
            :disabled="sending"
            @click="send(s)"
          >
            {{ s }}
          </button>
        </div>
        <div class="composer-row">
          <button
            class="mic-btn"
            :class="{ listening }"
            :disabled="!sttSupported || sending"
            :title="sttSupported ? '点一下开始说话，再点一下结束' : '当前浏览器不支持语音输入'"
            @click="voice.toggleMic"
          >
            {{ listening ? '⏹' : '🎙' }}
          </button>
          <textarea
            v-model="input"
            :placeholder="listening ? '正在听……' : '说点什么吧，也可以点麦克风说……'"
            maxlength="500"
            @keydown.enter.exact.prevent="onEnter"
          ></textarea>
          <button class="btn" :disabled="sending || !input.trim()" @click="send()">寄出</button>
        </div>
        <p v-if="!sttSupported" class="small-text" style="margin: 8px 0 0">
          当前浏览器不支持语音识别，建议使用 Chrome 或 Edge；文字聊天不受影响，语音回复仍会播放。
        </p>
        <p v-else class="small-text" style="margin: 8px 0 0">
          语音识别需要允许麦克风权限，首次使用时浏览器会询问。AI 回复会自动用声音念出。
        </p>
      </div>
    </section>
  </div>
</template>

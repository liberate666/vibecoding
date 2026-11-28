<script setup>
import { nextTick, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api'
import { showToast } from '../store'

const route = useRoute()
const loading = ref(true)
const character = ref(null)
const messages = ref([])
const suggestions = ref([])
const input = ref('')
const sending = ref(false)
const typing = ref(false)
const chatBody = ref(null)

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
})

async function send(text) {
  const content = (text ?? input.value).trim()
  if (!content || sending.value) return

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
      <p class="small-text" style="margin-top: 12px; border-top: 1px dashed rgba(62,57,53,.25); padding-top: 10px">
        这是一个虚拟角色，正在用模拟的方式陪你聊天。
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
        <span class="small-text">对话会保存在当前会话</span>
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
          <textarea
            v-model="input"
            placeholder="说点什么吧，哪怕只是「你好」……"
            maxlength="500"
            @keydown.enter.exact.prevent="onEnter"
          ></textarea>
          <button class="btn" :disabled="sending || !input.trim()" @click="send()">寄出</button>
        </div>
      </div>
    </section>
  </div>
</template>

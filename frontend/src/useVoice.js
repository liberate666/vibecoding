import { ref } from 'vue'
import { api } from './api'

const SEND_KEY = 'paper-voice-autosend'

function readFlag(key) {
  const value = localStorage.getItem(key)
  return value === null ? true : value === '1'
}

function errorMessage(code) {
  const messages = {
    'not-allowed': '麦克风权限被拒绝，请在地址栏允许麦克风后重试',
    'service-not-allowed': '当前环境不允许使用语音识别',
    'no-speech': '没有听到声音，再说一次试试',
    'audio-capture': '没有找到可用的麦克风',
    network: '语音识别依赖网络，请检查网络连接',
    'language-not-supported': '当前浏览器不支持中文语音识别',
  }
  return messages[code] || '语音识别出了点问题，请再试一次'
}

function cleanText(text) {
  return text
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/[*_#>`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function useVoice({ onFinalText } = {}) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  const sttSupported = Boolean(SpeechRecognition)
  const synthSupported = 'speechSynthesis' in window

  const listening = ref(false)
  const playing = ref(false)
  const interim = ref('')
  const voiceError = ref('')
  const autoSend = ref(readFlag(SEND_KEY))

  let recognition = null
  let finalText = ''
  let audioEl = null
  const audioCache = new Map()

  function getRecognition() {
    if (!sttSupported) return null
    if (recognition) return recognition

    const rec = new SpeechRecognition()
    rec.lang = 'zh-CN'
    rec.continuous = false
    rec.interimResults = true
    rec.maxAlternatives = 1

    rec.onstart = () => {
      listening.value = true
      voiceError.value = ''
    }
    rec.onresult = (event) => {
      let text = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        text += result[0].transcript
        if (result.isFinal) {
          finalText = text.trim()
        }
      }
      interim.value = text.trim()
    }
    rec.onerror = (event) => {
      listening.value = false
      if (event.error !== 'aborted') {
        voiceError.value = errorMessage(event.error)
      }
    }
    rec.onend = () => {
      listening.value = false
      const text = (finalText || interim.value).trim()
      finalText = ''
      interim.value = ''
      if (text) onFinalText?.(text)
    }

    recognition = rec
    return rec
  }

  function startListening() {
    if (!sttSupported || listening.value) return
    try {
      getRecognition().start()
      listening.value = true
    } catch {
      listening.value = false
      voiceError.value = '语音识别启动失败，请稍后再试'
    }
  }

  function stopListening() {
    recognition?.stop()
    listening.value = false
  }

  function toggleMic() {
    if (listening.value) stopListening()
    else startListening()
  }

  function stopAudio() {
    if (audioEl) {
      audioEl.pause()
      audioEl = null
    }
    if (synthSupported) {
      window.speechSynthesis.cancel()
    }
    playing.value = false
  }

  function speakFallback(text) {
    if (!synthSupported) return
    const voices = window.speechSynthesis.getVoices()
    const voice =
      voices.find(
        (v) =>
          /zh[-_]CN/i.test(v.lang) &&
          /Natural|Online|Xiaoxiao|Huihui|Yaoyao|female/i.test(v.name),
      ) ||
      voices.find((v) => /zh[-_]CN/i.test(v.lang)) ||
      voices.find((v) => /^zh/i.test(v.lang)) ||
      null

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'zh-CN'
    utterance.rate = 0.92
    utterance.pitch = 1.06
    if (voice) utterance.voice = voice
    utterance.onstart = () => {
      playing.value = true
    }
    utterance.onend = () => {
      playing.value = false
    }
    utterance.onerror = () => {
      playing.value = false
    }
    window.speechSynthesis.speak(utterance)
  }

  async function playVoice(text, character) {
    const speech = cleanText(text || '')
    if (!speech) return
    stopAudio()
    const cacheKey = `${character || ''}|${speech}`

    try {
      let url = audioCache.get(cacheKey)
      if (!url) {
        const blob = await api.tts(speech, character)
        url = URL.createObjectURL(blob)
        audioCache.set(cacheKey, url)
        if (audioCache.size > 12) {
          const [oldKey, oldUrl] = audioCache.entries().next().value
          audioCache.delete(oldKey)
          URL.revokeObjectURL(oldUrl)
        }
      }

      const audio = new Audio(url)
      audioEl = audio
      audio.onplay = () => {
        playing.value = true
      }
      audio.onended = () => {
        playing.value = false
        if (audioEl === audio) audioEl = null
      }
      audio.onerror = () => {
        playing.value = false
        speakFallback(speech)
      }
      await audio.play()
    } catch {
      speakFallback(speech)
    }
  }

  function toggleAutoSend() {
    autoSend.value = !autoSend.value
    localStorage.setItem(SEND_KEY, autoSend.value ? '1' : '0')
  }

  function clearError() {
    voiceError.value = ''
  }

  return {
    sttSupported,
    listening,
    playing,
    interim,
    voiceError,
    autoSend,
    toggleMic,
    startListening,
    stopListening,
    toggleAutoSend,
    playVoice,
    stopAudio,
    clearError,
  }
}

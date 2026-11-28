// 语音聊天组合式函数：浏览器语音识别（语音转文字）+ 浏览器语音合成（朗读回复）。
// 不依赖额外服务或 Key；识别能力取决于浏览器（Chrome / Edge 支持最好）。
//
// 每个 AI 朋友有独立的朗读声音预设（方言 + 性别 + 音调 + 语速），
// 见下方 VOICE_PROFILES。第一个 xiaoman 保持原设置（粤语），后三个分别为
// 温柔 / 小女孩 / 小男孩。选不到目标音色时会回退到同方言任意中文音，保证出声。

import { onUnmounted, ref } from 'vue';

const SpeechRecognitionCtor =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

// 四个 AI 朋友的朗读声音预设（按朋友列表顺序）：
//   1. xiaoman —— 保持不变（粤语女声，原设置）
//   2. ayu     —— 温柔（普通话女声，音调略高）
//   3. linjian —— 活泼小女孩（普通话女声，音调很高、语速快、有活力）
//   4. juzi    —— 小男孩（普通话男声，音调较高、少年感）
// 想调整某个角色，直接改下面对应字段即可（pitch 0~2，rate 0.1~10）。
const VOICE_PROFILES = {
  xiaoman:  { dialect: 'cantonese', gender: 'female', pitch: 0.9, rate: 1.0, label: '粤语' },
  ayu:      { dialect: 'mandarin',  gender: 'female', pitch: 1.1, rate: 1.0, label: '温柔' },
  linjian:  { dialect: 'mandarin',  gender: 'female', pitch: 1.85, rate: 1.15, label: '活泼小女孩' },
  juzi:     { dialect: 'mandarin',  gender: 'male',   pitch: 1.5, rate: 1.05, label: '小男孩' },
};
const DEFAULT_PROFILE = VOICE_PROFILES.xiaoman;

// 命中则视为高质量在线自然音色（Edge 在线神经网络音），优先选用。
const ONLINE_NATURAL = /online|natural|neural/i;
// 男声 / 女声关键词，用于按性别过滤。
const MALE_HINT = /Yunxi|Yunjian|Yunyang|Kangkang|Kang|WanLung|Danny|male|man|男/i;
const FEMALE_HINT =
  /female|woman|女|Xiaoxiao|Xiaoyi|Xiaoshuang|Xiaoyou|Xiaomo|Xiaorui|Xiaoyan|Xiaoyue|Xiaozhen|Xiaochen|Huihui|Yaoyao|Ting|HiuGaai|HiuMaan|Tracy|Sinji/i;

// 各方言 + 性别组合下的音色优先级（越靠前越优先）。
const VOICE_PRIORITY = {
  'cantonese-female': [/HiuGaai/i, /HiuMaan/i, /Tracy|Sinji|Ting/i],
  'mandarin-female': [
    /Xiaoxiao/i,
    /Xiaoyi/i,
    /Xiaoshuang|Xiaoyou|Xiaomo|Xiaorui|Xiaoyan|Xiaoyue|Xiaozhen|Xiaochen/i,
    /Huihui/i,
    /Yaoyao|Ting[- ]?Ting|Tingting/i,
  ],
  'mandarin-male': [/Yunjian/i, /Yunxi/i, /Yunyang/i, /Kangkang|Kang/i],
  'cantonese-male': [/WanLung/i, /Danny/i],
};

function langMatches(voice, dialect) {
  return dialect === 'cantonese'
    ? /^zh-(HK|yue)/i.test(voice.lang)
    : /^zh-CN/i.test(voice.lang);
}

// 按预设挑选音色：在线自然音优先 → 优先级列表 → 任意同方言音 → 任意中文音（兜底）。
function selectVoice(voices, profile) {
  if (!voices || !voices.length || !profile) return null;
  const key = `${profile.dialect}-${profile.gender}`;
  const sameDialect = voices.filter((v) => langMatches(v, profile.dialect));
  const wrongGender = profile.gender === 'female' ? MALE_HINT : FEMALE_HINT;
  let pool = sameDialect.filter((v) => !wrongGender.test(v.name));
  // 同方言同性没有 → 退回同方言任意性别，保证能出声。
  if (!pool.length) pool = sameDialect;
  // 同方言完全没有 → 退回任意中文音。
  if (!pool.length) pool = voices.filter((v) => /^zh/i.test(v.lang));
  if (!pool.length) return null;

  const natural = pool.filter((v) => ONLINE_NATURAL.test(v.name));
  const candidates = natural.length ? natural : pool;
  const priority = VOICE_PRIORITY[key] || [];
  for (const pattern of priority) {
    const hit = candidates.find((v) => pattern.test(v.name));
    if (hit) return hit;
  }
  return candidates[0];
}

// 去掉 Markdown / 代码 / 链接等朗读时会显得生硬的符号，让文本更口语化。
function cleanForSpeech(text) {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '链接')
    .replace(/\s+/g, ' ')
    .trim();
}

export function useVoice({ onInterim, onFinal, getCharacterId } = {}) {
  const supported = Boolean(SpeechRecognitionCtor);
  const listening = ref(false);
  const speaking = ref(false);
  const error = ref('');

  let recognition = null;
  let manualStop = false;
  let finalText = '';

  const hasSynth = typeof window !== 'undefined' && Boolean(window.speechSynthesis);
  let cachedVoices = [];
  let selectedVoice = null;    // 当前角色选中的音色
  let selectedKey = '';        // 选中时的 profile key（dialect-gender），用于判断是否需重选

  function currentProfile() {
    const id = typeof getCharacterId === 'function' ? getCharacterId() : null;
    return (id && VOICE_PROFILES[id]) || DEFAULT_PROFILE;
  }

  function refreshVoices() {
    if (!hasSynth) return;
    cachedVoices = window.speechSynthesis.getVoices();
    // 列表更新后，如果当前选中的音色已不在列表中，则标记需要重选。
    if (selectedVoice && !cachedVoices.some((v) => v.name === selectedVoice.name)) {
      selectedVoice = null;
    }
  }

  if (hasSynth) {
    refreshVoices();
    window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
  }

  function ensureVoiceFor(profile) {
    const key = `${profile.dialect}-${profile.gender}`;
    // 同角色同 key，且已选音色仍在列表中 → 复用，避免抖动。
    if (selectedVoice && selectedKey === key &&
        cachedVoices.some((v) => v.name === selectedVoice.name)) {
      return selectedVoice;
    }
    if (!cachedVoices.length) refreshVoices();
    const picked = selectVoice(cachedVoices, profile);
    if (picked) {
      selectedVoice = picked;
      selectedKey = key;
    }
    return picked;
  }

  function ensureRecognition() {
    if (!supported) return null;
    if (recognition) return recognition;

    recognition = new SpeechRecognitionCtor();
    recognition.lang = 'zh-CN';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const text = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalChunk += text;
        else interimChunk += text;
      }
      if (finalChunk) finalText += finalChunk;
      const text = finalText + interimChunk;
      if (typeof onInterim === 'function') onInterim(text);
    };

    recognition.onerror = (event) => {
      listening.value = false;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        error.value = '麦克风权限被拒绝，请在地址栏允许麦克风后重试';
      } else if (event.error === 'no-speech') {
        error.value = '没有听清，再试一次吧';
      } else if (event.error !== 'aborted') {
        error.value = '语音识别出了点问题，请稍后再试';
      }
    };

    recognition.onend = () => {
      listening.value = false;
      const text = (finalText || '').trim();
      if (text && typeof onFinal === 'function') onFinal(text, manualStop);
    };

    return recognition;
  }

  function start() {
    if (!supported || listening.value) return;
    error.value = '';
    finalText = '';
    manualStop = false;
    cancelSpeech();
    try {
      ensureRecognition().start();
      listening.value = true;
    } catch {
      listening.value = false;
      error.value = '语音识别启动失败，请重试';
    }
  }

  function stop() {
    manualStop = true;
    if (recognition && listening.value) recognition.stop();
    listening.value = false;
  }

  function toggle() {
    if (listening.value) stop();
    else start();
  }

  function cancelSpeech() {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    speaking.value = false;
  }

  // 按当前角色的预设朗读：整段一次性朗读，不插入额外停顿，
  // 由在线自然音色按标点自带韵律，听感更像正常说话。
  function speak(text) {
    if (!text || typeof window === 'undefined' || !window.speechSynthesis) return;
    cancelSpeech();
    const cleaned = cleanForSpeech(text);
    if (!cleaned) return;

    const profile = currentProfile();
    const voice = ensureVoiceFor(profile);

    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = voice
      ? voice.lang
      : profile.dialect === 'cantonese'
        ? 'zh-HK'
        : 'zh-CN';
    utterance.rate = profile.rate;
    utterance.pitch = profile.pitch;
    utterance.volume = 1;
    if (voice) utterance.voice = voice;

    utterance.onstart = () => {
      speaking.value = true;
    };
    utterance.onend = () => {
      speaking.value = false;
    };
    utterance.onerror = () => {
      speaking.value = false;
    };

    window.speechSynthesis.speak(utterance);
  }

  onUnmounted(() => {
    manualStop = true;
    if (hasSynth) {
      window.speechSynthesis.removeEventListener('voiceschanged', refreshVoices);
    }
    if (recognition) {
      try {
        recognition.abort();
      } catch {
        /* ignore */
      }
    }
    cancelSpeech();
  });

  return { supported, listening, speaking, error, start, stop, toggle, speak, cancelSpeech };
}

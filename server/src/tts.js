// 语音合成：优先微软神经音色（四个角色四种声线），不可用时回退百度女声。
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'

const ENABLED = !['0', 'false', 'off'].includes(String(process.env.TTS_ENABLED || '1').toLowerCase())
const PROVIDER = String(process.env.TTS_PROVIDER || 'auto').toLowerCase()

// 四个 AI 朋友的声线：御姐 / 甜美 / 大叔 / 青年
const PROFILES = {
  小满: {
    key: 'sweet',
    voice: 'zh-CN-XiaoyiNeural',
    rate: '+2%',
    pitch: '+8Hz',
    baidu: { spd: 5, pit: 7 },
  },
  橘子: {
    key: 'queen',
    voice: 'zh-CN-XiaoruiNeural',
    rate: '-6%',
    pitch: '-6Hz',
    baidu: { spd: 4, pit: 4 },
  },
  林间: {
    key: 'uncle',
    voice: 'zh-CN-YunjianNeural',
    rate: '-8%',
    pitch: '-12Hz',
    baidu: { spd: 4, pit: 3 },
  },
  阿屿: {
    key: 'youth',
    voice: 'zh-CN-YunxiNeural',
    rate: '+4%',
    pitch: '+0Hz',
    baidu: { spd: 5, pit: 6 },
  },
}

const DEFAULT_PROFILE = PROFILES['小满']
const cache = new Map()
const MAX_CACHE = 60
const cooldowns = new Map()
const EDGE_COOLDOWN = 2 * 60 * 1000

export function isAvailable() {
  return ENABLED
}

export function profileFor(name) {
  return PROFILES[name] || DEFAULT_PROFILE
}

async function edgeSynthesize(text, profile) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 12000, synthesisTimeoutMs: 20000 })
  try {
    await tts.setMetadata(profile.voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3)
    const { audioStream } = tts.toStream(text, {
      rate: profile.rate,
      pitch: profile.pitch,
      volume: '+0%',
    })
    const chunks = []
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('语音合成超时')), 22000)
      audioStream.on('data', (chunk) => chunks.push(chunk))
      audioStream.on('end', () => {
        clearTimeout(timer)
        resolve()
      })
      audioStream.on('error', (error) => {
        clearTimeout(timer)
        reject(error)
      })
    })
    const audio = Buffer.concat(chunks)
    return audio.length > 2000 ? audio : null
  } finally {
    try {
      tts.close()
    } catch {
      // 连接已关闭时忽略
    }
  }
}

async function download(url, referer) {
  const response = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
      Referer: referer,
      Accept: '*/*',
    },
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) return null
  const type = response.headers.get('content-type') || ''
  const buffer = Buffer.from(await response.arrayBuffer())
  if (!type.includes('audio') || buffer.length < 2000) return null
  return buffer
}

async function baiduSynthesize(text, profile) {
  const quoted = encodeURIComponent(text)
  const { spd, pit } = profile.baidu
  const sources = [
    [
      `https://tts.baidu.com/text2audio?tex=${quoted}&cuid=baike&lan=ZH&ctp=1&pdt=301&vol=9&per=0&spd=${spd}&pit=${pit}&rate=32`,
      'https://baike.baidu.com/',
    ],
    [
      `https://fanyi.baidu.com/gettts?lan=zh&text=${quoted}&spd=${spd}&source=web`,
      'https://fanyi.baidu.com/',
    ],
  ]
  for (const [url, referer] of sources) {
    try {
      const audio = await download(url, referer)
      if (audio) return audio
    } catch (error) {
      console.warn('备用语音请求失败:', error.message)
    }
  }
  return null
}

export async function synthesize(text, characterName) {
  const content = String(text || '').trim()
  if (!ENABLED || !content) return null

  const profile = profileFor(characterName)
  const key = `${profile.key}|${content}`
  if (cache.has(key)) {
    const hit = cache.get(key)
    return { audio: hit.audio, engine: hit.engine }
  }

  let audio = null
  let engine = ''

  if (PROVIDER !== 'baidu' && Date.now() >= (cooldowns.get(profile.key) || 0)) {
    try {
      audio = await edgeSynthesize(content.slice(0, 300), profile)
      if (audio) engine = 'edge'
    } catch (error) {
      console.warn(`微软神经音色不可用（${profile.key}/${profile.voice}）:`, error.message)
    }
    if (!audio) cooldowns.set(profile.key, Date.now() + EDGE_COOLDOWN)
  }

  if (!audio && PROVIDER !== 'edge') {
    audio = await baiduSynthesize(content.slice(0, 300), profile)
    if (audio) engine = 'baidu'
  }

  if (!audio) return null

  cache.set(key, { audio, engine })
  if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value)
  return { audio, engine }
}

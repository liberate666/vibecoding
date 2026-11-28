// 语音合成：百度翻译女声接口，温柔接近真人；结果做进程内缓存。
const ENABLED = !['0', 'false', 'off'].includes(String(process.env.TTS_ENABLED || '1').toLowerCase())
const SPEED = Number(process.env.TTS_BAIDU_SPEED || 5)

const cache = new Map()
const MAX_CACHE = 40

export function isAvailable() {
  return ENABLED
}

function cacheKey(text) {
  return `${SPEED}|${text}`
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

async function baiduSynthesize(text) {
  const quoted = encodeURIComponent(text)
  const sources = [
    [
      `https://fanyi.baidu.com/gettts?lan=zh&text=${quoted}&spd=${SPEED}&source=web`,
      'https://fanyi.baidu.com/',
    ],
    [
      `https://tts.baidu.com/text2audio?tex=${quoted}&cuid=baike&lan=ZH&ctp=1&pdt=301&vol=9&rate=32&per=0`,
      'https://baike.baidu.com/',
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

export async function synthesize(text) {
  const content = String(text || '').trim()
  if (!ENABLED || !content) return null

  const key = cacheKey(content)
  if (cache.has(key)) return cache.get(key)

  const audio = await baiduSynthesize(content.slice(0, 300))
  if (!audio) return null

  cache.set(key, audio)
  if (cache.size > MAX_CACHE) {
    cache.delete(cache.keys().next().value)
  }
  return audio
}

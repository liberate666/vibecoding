import './env.js'

import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import * as store from './store.js'
import * as llm from './llm.js'
import * as tts from './tts.js'
import {
  SUGGESTIONS,
  SCENE_LABELS,
  evaluateScene,
  generateOpenings,
} from './content.js'
import {
  AFFIRMATIONS,
  MOOD_LABELS,
  SCENE_CHOICES,
  characters,
  tasks,
  topics,
} from './seed.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TZ = 'Asia/Shanghai'
const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']
const WEEKDAY_INDEX = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }
const COOKIE_NAME = 'pl_sid'
const PORT = Number(process.env.PORT || 8000)

const sceneLabels = Object.fromEntries(SCENE_CHOICES)

/* ---------------- 时间工具 ---------------- */

function todayISO() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function weekdayIndex() {
  const short = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(new Date())
  return WEEKDAY_INDEX[short] ?? 0
}

function currentHour() {
  const raw = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    hour12: false,
  }).format(new Date())
  return Number(raw) % 24
}

function dateLabel(iso) {
  const [, month, day] = iso.split('-').map(Number)
  return `${month}月${day}日`
}

function addDays(iso, delta) {
  const [year, month, day] = iso.split('-').map(Number)
  const stamp = Date.UTC(year, month - 1, day) + delta * 86400000
  return new Date(stamp).toISOString().slice(0, 10)
}

function ordinal(iso) {
  const [year, month, day] = iso.split('-').map(Number)
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000) + 719163
}

/* ---------------- HTTP 工具 ---------------- */

function parseCookies(header) {
  const result = {}
  for (const part of String(header || '').split(';')) {
    const index = part.indexOf('=')
    if (index < 0) continue
    result[part.slice(0, index).trim()] = part.slice(index + 1).trim()
  }
  return result
}

function withSession(req, res) {
  let sid = parseCookies(req.headers.cookie)[COOKIE_NAME]
  if (!/^[0-9a-f-]{36}$/i.test(sid || '')) {
    sid = crypto.randomUUID()
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`,
    )
  }
  return { sid, session: store.getSession(sid) }
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

function readBody(req) {
  return new Promise((resolve) => {
    let size = 0
    const chunks = []
    let done = false
    const finish = () => {
      if (done) return
      done = true
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'))
      } catch {
        resolve({})
      }
    }
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 1024 * 1024) {
        req.destroy()
        finish()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', finish)
    req.on('error', finish)
  })
}

/* ---------------- 视图数据 ---------------- */

function characterDict(character) {
  return {
    id: character.id,
    name: character.name,
    role: character.role,
    tagline: character.tagline,
    description: character.description,
    traits: character.traits.split(',').filter(Boolean),
    avatar: character.avatar,
    color: character.color,
    greeting: character.greeting,
    suggestions: (SUGGESTIONS[character.name] || []).slice(0, 4),
  }
}

function topicDict(topic, favorites) {
  return {
    id: topic.id,
    text: topic.text,
    scene: topic.scene,
    scene_label: sceneLabels[topic.scene] || '',
    favorite: Boolean(favorites && favorites.has(topic.id)),
  }
}

function diaryDict(entry) {
  const [label, emoji] = MOOD_LABELS[entry.mood] || MOOD_LABELS[3]
  return {
    id: entry.id,
    date: entry.date,
    date_label: dateLabel(entry.date),
    mood: entry.mood,
    mood_label: label,
    mood_emoji: emoji,
    content: entry.content,
    highlight: entry.highlight,
  }
}

function sortedDiaries(session) {
  return Object.values(session.diaries).sort((a, b) =>
    a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1,
  )
}

function summary(session) {
  const entries = sortedDiaries(session)
  if (!entries.length) {
    return { count: 0, average: 0, streak: 0, text: '写下第一篇手账，就是很好的开始。' }
  }

  const average = Math.round((entries.reduce((sum, item) => sum + item.mood, 0) / entries.length) * 10) / 10
  let streak = 0
  let cursor = todayISO()
  while (session.diaries[cursor]) {
    streak += 1
    cursor = addDays(cursor, -1)
  }

  let text
  if (average >= 4) {
    text = '这一周你的心情整体明亮，记得把让你开心的小事记下来。'
  } else if (average >= 3) {
    text = '日子有起有伏，但你一直在认真记录，这本身就很了不起。'
  } else {
    text = '最近有些辛苦吧。允许自己慢一点，手账会替你记得走过的路。'
  }
  return { count: entries.length, average, streak, text }
}

function findCharacter(rawId) {
  const id = Number(rawId)
  return characters.find((item) => item.id === id) || null
}

function findTopic(rawId) {
  const id = Number(rawId)
  return topics.find((item) => item.id === id) || null
}

/* ---------------- 接口 ---------------- */

async function handleHome(req, res) {
  const { session } = withSession(req, res)
  const today = todayISO()
  const hour = currentHour()
  let greeting = '晚上好'
  if (hour < 11) greeting = '早上好'
  else if (hour < 14) greeting = '中午好'
  else if (hour < 18) greeting = '下午好'

  const doneIds = new Set(session.tasks)
  let dailyTask = tasks[(ordinal(today) - 1) % tasks.length]
  if (doneIds.has(dailyTask.id)) {
    dailyTask = tasks.find((item) => !doneIds.has(item.id)) || dailyTask
  }

  const dailyTopic = topics[(ordinal(today) - 1) % topics.length]
  const favorites = new Set(session.favorites)
  const todayDiary = session.diaries[today]

  sendJson(res, 200, {
    greeting,
    date_label: `${dateLabel(today)} · 星期${WEEKDAYS[weekdayIndex()]}`,
    affirmation: AFFIRMATIONS[Math.floor(Math.random() * AFFIRMATIONS.length)],
    daily_task: {
      id: dailyTask.id,
      day_index: dailyTask.day_index,
      title: dailyTask.title,
      hint: dailyTask.hint,
      sticker_emoji: dailyTask.sticker_emoji,
      sticker_name: dailyTask.sticker_name,
      completed: doneIds.has(dailyTask.id),
    },
    progress: { done: doneIds.size, total: tasks.length },
    mood: todayDiary ? diaryDict(todayDiary) : null,
    characters: characters.slice(0, 3).map(characterDict),
    daily_topic: topicDict(dailyTopic, favorites),
    recent_diaries: sortedDiaries(session).slice(0, 2).map(diaryDict),
    summary: summary(session),
  })
}

function handleCharacters(req, res) {
  sendJson(res, 200, { characters: characters.map(characterDict) })
}

function handleAiStatus(req, res) {
  sendJson(res, 200, {
    configured: llm.isConfigured(),
    provider: 'DeepSeek',
    model: llm.modelName(),
    tts: tts.isAvailable(),
  })
}

async function handleTts(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: '不支持的方法' })
  const body = await readBody(req)
  const text = String(body.text || '').trim().slice(0, 300)
  if (!text) return sendJson(res, 400, { error: '没有要朗读的内容' })

  const raw = String(body.character || '').trim()
  const character =
    characters.find((item) => String(item.id) === raw) ||
    characters.find((item) => item.name === raw) ||
    characters[0]

  const result = await tts.synthesize(text, character.name)
  if (!result) return sendJson(res, 503, { error: '语音合成暂不可用' })

  res.writeHead(200, {
    'Content-Type': 'audio/mpeg',
    'Content-Length': result.audio.length,
    'Cache-Control': 'public, max-age=86400',
    'X-TTS-Engine': result.engine,
  })
  res.end(result.audio)
}

async function handleChat(req, res, rawId) {
  const { session } = withSession(req, res)
  const character = findCharacter(rawId)
  if (!character) return sendJson(res, 404, { error: '角色不存在' })

  const messages = session.chats[character.id] || []

  if (req.method === 'GET') {
    return sendJson(res, 200, {
      character: characterDict(character),
      messages: messages.slice(-60),
      suggestions: (SUGGESTIONS[character.name] || []).slice(0, 4),
    })
  }

  if (req.method === 'POST') {
    const body = await readBody(req)
    let content = String(body.content || '').trim()
    if (!content) return sendJson(res, 400, { error: '说点什么吧' })
    content = content.slice(0, 500)

    const history = messages.slice(-10)
    const userMessage = { id: store.nextId(), role: 'user', content }
    const [replyText, engine] = await llm.reply(character, history, content)
    const aiMessage = { id: store.nextId(), role: 'ai', content: replyText }

    messages.push(userMessage, aiMessage)
    session.chats[character.id] = messages
    store.persist()

    return sendJson(res, 200, {
      user: userMessage,
      reply: aiMessage,
      suggestions: llm.suggestions(character),
      engine,
    })
  }

  return sendJson(res, 405, { error: '不支持的方法' })
}

function handleTopics(req, res) {
  const { session } = withSession(req, res)
  const scene = new URL(req.url, 'http://localhost').searchParams.get('scene') || ''
  const favorites = new Set(session.favorites)
  const list = scene ? topics.filter((item) => item.scene === scene) : topics
  sendJson(res, 200, {
    topics: list.map((item) => topicDict(item, favorites)),
    scenes: SCENE_CHOICES.map(([value, label]) => ({ value, label })),
  })
}

function handleTopicDraw(req, res) {
  const { session } = withSession(req, res)
  const scene = new URL(req.url, 'http://localhost').searchParams.get('scene') || ''
  const pool = scene ? topics.filter((item) => item.scene === scene) : topics
  if (!pool.length) return sendJson(res, 404, { error: '这个话题分类还没有卡片' })
  const topic = pool[Math.floor(Math.random() * pool.length)]
  sendJson(res, 200, { topic: topicDict(topic, new Set(session.favorites)) })
}

function handleTopicFavorite(req, res, rawId) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: '不支持的方法' })
  const { session } = withSession(req, res)
  const topic = findTopic(rawId)
  if (!topic) return sendJson(res, 404, { error: '话题不存在' })

  const index = session.favorites.indexOf(topic.id)
  let favorite
  if (index >= 0) {
    session.favorites.splice(index, 1)
    favorite = false
  } else {
    session.favorites.push(topic.id)
    favorite = true
  }
  store.persist()
  sendJson(res, 200, { favorite, id: topic.id })
}

async function handleOpening(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: '不支持的方法' })
  const body = await readBody(req)
  const scene = body.scene || 'newfriend'
  const tone = body.tone || 'natural'
  const name = String(body.name || '').trim().slice(0, 8) || '我'
  const [lines, tip] = generateOpenings(scene, tone, name)
  sendJson(res, 200, {
    lines,
    tip,
    scene_label: SCENE_LABELS[scene] || '想认识新朋友',
  })
}

async function handleFeedback(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: '不支持的方法' })
  const body = await readBody(req)
  const messages = Array.isArray(body.messages) ? body.messages : []
  sendJson(res, 200, evaluateScene(messages))
}

async function handleDiaries(req, res) {
  const { session } = withSession(req, res)

  if (req.method === 'GET') {
    return sendJson(res, 200, {
      diaries: sortedDiaries(session).slice(0, 30).map(diaryDict),
      summary: summary(session),
    })
  }

  if (req.method === 'POST') {
    const body = await readBody(req)
    let mood = Number.parseInt(body.mood, 10)
    if (!Number.isFinite(mood)) mood = 3
    mood = Math.min(5, Math.max(1, mood))

    const today = todayISO()
    const existing = session.diaries[today]
    const created = !existing
    const entry = existing || {
      id: store.nextId(),
      date: today,
      mood,
      content: '',
      highlight: '',
    }
    entry.mood = mood
    if ('content' in body) entry.content = String(body.content || '').trim().slice(0, 1000)
    if ('highlight' in body) entry.highlight = String(body.highlight || '').trim().slice(0, 160)
    session.diaries[today] = entry
    store.persist()

    return sendJson(res, 200, {
      diary: diaryDict(entry),
      created,
      summary: summary(session),
    })
  }

  return sendJson(res, 405, { error: '不支持的方法' })
}

function handleTasks(req, res) {
  const { session } = withSession(req, res)
  const doneIds = new Set(session.tasks)
  const list = tasks.map((task) => ({
    id: task.id,
    day_index: task.day_index,
    title: task.title,
    hint: task.hint,
    sticker_emoji: task.sticker_emoji,
    sticker_name: task.sticker_name,
    completed: doneIds.has(task.id),
  }))
  sendJson(res, 200, { tasks: list, progress: { done: doneIds.size, total: tasks.length } })
}

function handleTaskComplete(req, res, rawId) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: '不支持的方法' })
  const { session } = withSession(req, res)
  const task = tasks.find((item) => item.id === Number(rawId))
  if (!task) return sendJson(res, 404, { error: '任务不存在' })

  if (!session.tasks.includes(task.id)) {
    session.tasks.push(task.id)
    store.persist()
  }
  sendJson(res, 200, {
    completed: true,
    sticker: { emoji: task.sticker_emoji, name: task.sticker_name },
    progress: { done: session.tasks.length, total: tasks.length },
  })
}

/* ---------------- 静态资源与 SPA ---------------- */

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
}

function firstExisting(candidates) {
  return candidates.find((item) => item && fs.existsSync(item)) || null
}

const HTML_FILE = firstExisting([
  process.env.HTML_DIR && path.join(process.env.HTML_DIR, 'index.html'),
  path.join(ROOT, 'html', 'index.html'),
  path.join(ROOT, 'public', 'index.html'),
  path.join(ROOT, '..', 'frontend', 'dist', 'index.html'),
])

const ASSET_ROOTS = [
  process.env.ASSET_DIR,
  path.join(ROOT, '__trae_deploy_assets__'),
  path.join(ROOT, '..', 'frontend', 'dist'),
].filter(Boolean)

function serveAsset(pathname, req, res) {
  const relative = pathname.replace(/^\/_assets\/[^/]+\//, '').replace(/^\/+/, '')
  if (!relative || relative.includes('..')) return false
  for (const base of ASSET_ROOTS) {
    const file = path.resolve(base, relative)
    if (!file.startsWith(path.resolve(base))) continue
    try {
      const stat = fs.statSync(file)
      if (!stat.isFile()) continue
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Content-Length': stat.size,
        'Cache-Control': 'public, max-age=31536000, immutable',
      })
      if (req.method === 'HEAD') return res.end(), true
      fs.createReadStream(file).pipe(res)
      return true
    } catch {
      // 继续找下一个目录
    }
  }
  return false
}

function serveSpa(req, res) {
  if (!HTML_FILE) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end('前端尚未构建：本地开发请访问 Vite 的 5173 端口')
  }
  const html = fs.readFileSync(HTML_FILE)
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': html.length,
    'Cache-Control': 'no-store',
  })
  if (req.method === 'HEAD') return res.end()
  res.end(html)
}

/* ---------------- 路由 ---------------- */

async function route(req, res) {
  const { pathname } = new URL(req.url, 'http://localhost')

  if (pathname === '/healthz') return sendJson(res, 200, { ok: true })

  if (pathname.startsWith('/api/')) {
    if (pathname === '/api/home/') return handleHome(req, res)
    if (pathname === '/api/characters/') return handleCharacters(req, res)
    if (pathname === '/api/ai/status/') return handleAiStatus(req, res)
    if (pathname === '/api/tts/') return handleTts(req, res)
    if (pathname === '/api/topics/') return handleTopics(req, res)
    if (pathname === '/api/topics/draw/') return handleTopicDraw(req, res)
    if (pathname === '/api/icebreaker/opening/') return handleOpening(req, res)
    if (pathname === '/api/icebreaker/feedback/') return handleFeedback(req, res)
    if (pathname === '/api/diaries/') return handleDiaries(req, res)
    if (pathname === '/api/tasks/') return handleTasks(req, res)

    let match = pathname.match(/^\/api\/chat\/(\d+)\/$/)
    if (match) return handleChat(req, res, match[1])
    match = pathname.match(/^\/api\/topics\/(\d+)\/favorite\/$/)
    if (match) return handleTopicFavorite(req, res, match[1])
    match = pathname.match(/^\/api\/tasks\/(\d+)\/complete\/$/)
    if (match) return handleTaskComplete(req, res, match[1])

    return sendJson(res, 404, { error: '接口不存在' })
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { error: '不支持的方法' })
  }

  if (pathname.startsWith('/_assets/')) {
    if (serveAsset(pathname, req, res)) return
    return sendJson(res, 404, { error: '资源不存在' })
  }

  return serveSpa(req, res)
}

const server = http.createServer((req, res) => {
  route(req, res).catch((error) => {
    console.error('请求处理失败:', error)
    if (!res.headersSent) sendJson(res, 500, { error: '服务出了点小问题，请稍后再试' })
    else res.end()
  })
})

store.load()
server.listen(PORT, '0.0.0.0', () => {
  console.log(`纸间来信 Node 服务已启动：http://0.0.0.0:${PORT}`)
  console.log(`LLM: ${llm.isConfigured() ? llm.modelName() : '未配置，使用本地规则引擎'}`)
  console.log(`前端入口: ${HTML_FILE || '未找到，本地开发走 Vite'}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
  })
}

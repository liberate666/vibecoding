// 「纸间来信」服务端：Express + JSON 文件持久化（单用户 MVP）
// AI 回复逻辑全部在 ai.js 中模拟，未来可替换为真实模型调用。

import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

import {
  createSeed,
  characters,
  topics,
  missions,
  moods,
  openerScenes,
  toneLabels,
  scenarios,
} from './seed.js';
import {
  buildCharacterReply,
  buildOpeners,
  buildRoleplayReply,
  buildRoleplayFeedback,
  buildWeeklyReview,
} from './ai.js';
import { generateCharacterReply, llmEnabled } from './llm.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// 本地开发写入 server/data；部署环境（NODE_ENV=production）写入可写的临时目录。
const DATA_DIR =
  process.env.DATA_DIR ||
  (process.env.NODE_ENV === 'production'
    ? path.join(os.tmpdir(), 'between-the-lines-data')
    : path.join(__dirname, 'data'));
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PORT = process.env.PORT || 3001;

function loadDb() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    if (!parsed?.user || !parsed?.chats) throw new Error('invalid db');
    return parsed;
  } catch {
    const seed = createSeed();
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2));
    return seed;
  }
}

let db = loadDb();

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// 简单的内存限流：同一 IP 每分钟最多 15 条聊天消息，避免公开站点刷爆模型额度。
const CHAT_WINDOW_MS = 60_000;
const CHAT_LIMIT = 15;
const chatBuckets = new Map();

function chatRateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip || 'unknown';
  const bucket = chatBuckets.get(key);
  if (!bucket || now - bucket.start >= CHAT_WINDOW_MS) {
    chatBuckets.set(key, { start: now, count: 1 });
    return next();
  }
  if (bucket.count >= CHAT_LIMIT) {
    res.set('Retry-After', String(Math.ceil((CHAT_WINDOW_MS - (now - bucket.start)) / 1000)));
    return res.status(429).json({ error: '消息发得有点快，休息一下再聊吧' });
  }
  bucket.count += 1;
  next();
}

setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of chatBuckets) {
    if (now - bucket.start >= CHAT_WINDOW_MS) chatBuckets.delete(key);
  }
}, 5 * 60_000).unref();

const nowIso = () => new Date().toISOString();
const todayKey = () => {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

const findCharacter = (id) => characters.find((c) => c.id === id);
const findScenario = (id) => scenarios.find((s) => s.id === id);
const findMood = (key) => moods.find((m) => m.key === key);

function publicScenarios() {
  return scenarios.map(({ stages, ...rest }) => rest);
}

function addSticker({ emoji, label }) {
  const exists = db.user.stickers.some((s) => s.label === label);
  if (!exists) {
    db.user.stickers.push({ id: randomUUID(), emoji, label, date: nowIso() });
  }
  return !exists;
}

function buildState() {
  const today = todayKey();
  const completedIds = new Set(db.user.completedMissions.map((m) => m.id));
  const todayMission = missions.find((m) => !completedIds.has(m.id)) || null;
  const dayTopic = topics[Math.floor(Date.now() / 86400000) % topics.length];

  const chats = characters
    .map((c) => {
      const msgs = db.chats[c.id] || [];
      const last = msgs[msgs.length - 1];
      return {
        characterId: c.id,
        count: msgs.length,
        last: last ? { role: last.role, text: last.text, at: last.at } : null,
      };
    })
    .filter((c) => c.last)
    .sort((a, b) => new Date(b.last.at) - new Date(a.last.at));

  return {
    today,
    todayMood: db.user.moodLog.find((m) => m.date === today) || null,
    todayMission,
    dayTopic,
    chats,
    weeklyReview: buildWeeklyReview(db.user.journals, db.user.stickers),
  };
}

app.get('/api/health', (req, res) => res.json({ ok: true }));

// 一次性拉取前端所需的全部数据
app.get('/api/state', (req, res) => {
  res.json({
    user: db.user,
    characters,
    topics,
    missions,
    moods,
    openerScenes,
    toneLabels,
    scenarios: publicScenarios(),
    llmEnabled: llmEnabled(),
    ...buildState(),
  });
});

app.get('/api/state/today', (req, res) => res.json(buildState()));

// ---------- AI 聊天 ----------
app.get('/api/chat/:characterId', (req, res) => {
  if (!findCharacter(req.params.characterId)) return res.status(404).json({ error: '角色不存在' });
  res.json({ messages: db.chats[req.params.characterId] || [] });
});

app.post('/api/chat/:characterId', chatRateLimit, async (req, res, next) => {
  try {
    const character = findCharacter(req.params.characterId);
    if (!character) return res.status(404).json({ error: '角色不存在' });

    const text = String(req.body?.message || '').trim();
    if (!text) return res.status(400).json({ error: '消息不能为空' });
    if (text.length > 500) {
      return res.status(400).json({ error: '消息太长了，精简到 500 字以内吧' });
    }

    if (!db.chats[character.id]) db.chats[character.id] = [];
    const messages = db.chats[character.id];
    messages.push({ id: randomUUID(), role: 'user', text, at: nowIso() });

    let result = null;
    let source = 'mock';

    // 配置了 LLM_API_KEY 时调用大模型；失败时回退到本地模拟，保证聊天不中断。
    if (llmEnabled()) {
      try {
        const reply = await generateCharacterReply(character, messages);
        result = { reply, suggestions: character.suggestions.slice(0, 3) };
        source = 'llm';
      } catch (err) {
        console.error('[llm] 调用失败，回退到模拟回复：', err.message);
      }
    }

    if (!result) {
      const fallback = buildCharacterReply(character, text, messages.length);
      result = { reply: fallback.reply, suggestions: fallback.suggestions };
    }

    const replyMessage = {
      id: randomUUID(),
      role: 'character',
      text: result.reply,
      at: nowIso(),
    };
    messages.push(replyMessage);
    save();

    res.json({
      messages: messages.slice(-60),
      reply: replyMessage,
      suggestions: result.suggestions,
      source,
    });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/chat/:characterId', (req, res) => {
  db.chats[req.params.characterId] = [];
  save();
  res.json({ ok: true });
});

// ---------- 心情与日记 ----------
app.post('/api/mood', (req, res) => {
  const mood = findMood(req.body?.key);
  if (!mood) return res.status(400).json({ error: '心情不存在' });

  const today = todayKey();
  db.user.moodLog = db.user.moodLog.filter((m) => m.date !== today);
  const entry = { date: today, key: mood.key, at: nowIso() };
  db.user.moodLog.push(entry);
  save();

  res.json({ moodLog: db.user.moodLog, todayMood: entry });
});

app.get('/api/journal', (req, res) => res.json({ journals: db.user.journals }));

app.post('/api/journal', (req, res) => {
  const text = String(req.body?.text || '').trim();
  const success = String(req.body?.success || '').trim();
  if (!text && !success) return res.status(400).json({ error: '写点什么再保存吧' });

  const mood = findMood(req.body?.mood);
  const entry = {
    id: randomUUID(),
    date: todayKey(),
    mood: mood ? mood.key : null,
    text,
    success,
    createdAt: nowIso(),
  };
  db.user.journals.unshift(entry);
  save();

  res.json({ entry, journals: db.user.journals });
});

app.delete('/api/journal/:id', (req, res) => {
  db.user.journals = db.user.journals.filter((j) => j.id !== req.params.id);
  save();
  res.json({ journals: db.user.journals });
});

// ---------- 破冰话题 ----------
app.get('/api/topics/random', (req, res) => {
  const scene = String(req.query.scene || '').trim();
  const pool = scene ? topics.filter((t) => t.scene === scene) : topics;
  const list = pool.length ? pool : topics;
  res.json({ topic: list[Math.floor(Math.random() * list.length)] });
});

app.post('/api/topics/:id/favorite', (req, res) => {
  const id = req.params.id;
  if (!topics.some((t) => t.id === id)) return res.status(404).json({ error: '话题不存在' });

  const favorited = db.user.favoriteTopics.includes(id);
  db.user.favoriteTopics = favorited
    ? db.user.favoriteTopics.filter((t) => t !== id)
    : [...db.user.favoriteTopics, id];
  save();

  res.json({ favorited: !favorited, favoriteTopics: db.user.favoriteTopics });
});

// ---------- 开场白话术 ----------
app.post('/api/openers', (req, res) => {
  const scene = String(req.body?.scene || 'greeting');
  const tone = String(req.body?.tone || 'natural');
  res.json({ scene, tone, lines: buildOpeners(scene, tone) });
});

// ---------- 社交情景模拟 ----------
app.post('/api/roleplay/:id/reply', (req, res) => {
  const scenario = findScenario(req.params.id);
  if (!scenario) return res.status(404).json({ error: '情景不存在' });

  const turn = Number(req.body?.turn) || 0;
  res.json({ text: buildRoleplayReply(scenario, turn, String(req.body?.message || '')) });
});

app.post('/api/roleplay/:id/feedback', (req, res) => {
  const scenario = findScenario(req.params.id);
  if (!scenario) return res.status(404).json({ error: '情景不存在' });

  const messages = Array.isArray(req.body?.messages)
    ? req.body.messages.map((m) => String(m)).filter(Boolean)
    : [];
  const feedback = buildRoleplayFeedback(scenario, messages);

  if (feedback.badge) addSticker(feedback.badge);
  save();

  res.json({ feedback, stickers: db.user.stickers });
});

// ---------- 成长任务 ----------
app.post('/api/missions/:id/complete', (req, res) => {
  const mission = missions.find((m) => m.id === req.params.id);
  if (!mission) return res.status(404).json({ error: '任务不存在' });

  const done = db.user.completedMissions.some((m) => m.id === mission.id);
  if (!done) {
    db.user.completedMissions.push({ id: mission.id, date: todayKey(), at: nowIso() });
    addSticker(mission.sticker);
    save();
  }

  res.json({
    completed: true,
    user: db.user,
    todayMission: buildState().todayMission,
  });
});

app.get('/api/review/weekly', (req, res) => {
  res.json(buildWeeklyReview(db.user.journals, db.user.stickers));
});

// ---------- 个人资料 ----------
app.patch('/api/user', (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (name) db.user.name = name.slice(0, 20);
  save();
  res.json({ user: db.user });
});

// 生产环境托管前端构建产物
const WEB_DIST = path.join(__dirname, '..', 'web', 'dist');
if (fs.existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST));
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(WEB_DIST, 'index.html')));
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: '服务器开小差了，请稍后再试' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`「纸间来信」服务端已启动：http://0.0.0.0:${PORT}`);
});

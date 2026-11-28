// 大模型接入层：兼容 OpenAI Chat Completions 协议（DeepSeek / OpenAI / Moonshot 等）。
// 配置只从服务端环境变量读取，API Key 不会下发到前端。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let envLoaded = false;

// 读取项目根目录的 .env（不覆盖已存在的环境变量）
function loadEnv() {
  if (envLoaded) return;
  envLoaded = true;
  try {
    const raw = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const index = trimmed.indexOf('=');
      if (index === -1) continue;
      const key = trimmed.slice(0, index).trim();
      let value = trimmed.slice(index + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (key && process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // 没有 .env 时继续使用模拟回复
  }
}

export function getLlmConfig() {
  loadEnv();
  return {
    apiKey: (process.env.LLM_API_KEY || '').trim(),
    baseUrl: (process.env.LLM_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, ''),
    model: (process.env.LLM_MODEL || 'deepseek-chat').trim(),
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS) || 30000,
  };
}

export function llmEnabled() {
  return Boolean(getLlmConfig().apiKey);
}

export function buildSystemPrompt(character) {
  return [
    `你是「${character.name}」，${character.type}，在朋友关系里扮演${character.role}。`,
    character.about,
    `你的自我介绍：「${character.intro}」`,
    `你的兴趣：${character.interests.join('、')}。`,
    `你给人的感觉：${character.tags.join('、')}。`,
    '',
    '你们在一个温暖的手账式社交练习空间「纸间来信」里聊天，用户可能是想练习聊天、排解情绪或寻找陪伴的年轻人。',
    '回复要求：',
    '1. 用中文口语化地聊天，像真实的朋友，不要客服腔。',
    '2. 每次 1-3 句话，简短自然，不要长篇大论。',
    '3. 保持角色稳定的性格和说话节奏；可以顺着用户的话追问，让对话继续。',
    '4. 用户难过时先共情、不评判、不说教、不贴标签。',
    '5. 你是 AI 角色，不是真人；如果用户问起，要坦诚说明。',
    '6. 不要输出标题、列表或 Markdown 格式。',
  ].join('\n');
}

function toApiMessages(character, messages) {
  const history = messages.slice(-12).map((message) => ({
    role: message.role === 'user' ? 'user' : 'assistant',
    content: message.text,
  }));
  return [{ role: 'system', content: buildSystemPrompt(character) }, ...history];
}

export async function generateCharacterReply(character, messages) {
  const { apiKey, baseUrl, model, timeoutMs } = getLlmConfig();
  if (!apiKey) throw new Error('LLM_API_KEY 未配置');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: toApiMessages(character, messages),
        temperature: 0.85,
        max_tokens: 300,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(
        `大模型接口返回 ${response.status}${detail ? `：${detail.slice(0, 200)}` : ''}`
      );
    }

    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('大模型返回了空内容');
    return text;
  } finally {
    clearTimeout(timer);
  }
}

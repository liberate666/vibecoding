// 模拟 AI 层：按角色性格与用户语句意图拼装回复。
// 未来接入真实模型时，只需在这里替换 buildCharacterReply / buildRoleplayReply，
// API Key 保留在服务端，前端不需要改动。

import { openers, moods } from './seed.js';

const SAD_WORDS = ['难过', '累', '烦', '焦虑', '紧张', '害怕', '孤单', '不开心', '压力', '哭', '崩溃', '委屈', '迷茫', '社恐', '不敢'];
const HAPPY_WORDS = ['开心', '高兴', '喜欢', '好棒', '成功', '做到', '顺利', '幸福', '快乐', '惊喜'];
const GREET_WORDS = ['你好', '嗨', 'hi', 'hello', '在吗', '哈喽', '早上好', '晚上好', '早安', '晚安'];
const THANKS_WORDS = ['谢谢', '感谢'];

function pick(list, seed = 0) {
  if (!list || !list.length) return '';
  const i = Math.abs(Math.floor(seed)) % list.length;
  return list[i];
}

export function detectIntent(text) {
  const t = (text || '').trim();
  if (!t) return 'empty';
  if (THANKS_WORDS.some((w) => t.includes(w))) return 'thanks';
  if (SAD_WORDS.some((w) => t.includes(w))) return 'sad';
  if (HAPPY_WORDS.some((w) => t.includes(w))) return 'happy';
  if (GREET_WORDS.some((w) => t.toLowerCase().includes(w))) return 'greet';
  if (t.length <= 4) return 'short';
  if (/[?？]$/.test(t)) return 'question';
  return 'share';
}

export function buildCharacterReply(character, message, historyCount = 0) {
  const voice = character.voice || {};
  const intent = detectIntent(message);
  const seed = historyCount + (message || '').length * 7;

  const parts = [];
  switch (intent) {
    case 'empty':
      return { reply: pick(voice.greet, seed), suggestions: character.suggestions };
    case 'short':
      parts.push(pick(voice.short || voice.curious, seed));
      if (intent === 'short' && (message || '').length <= 2) {
        parts.push(pick(voice.curious, seed + 1));
      }
      break;
    case 'greet':
      parts.push(pick(voice.greet, seed));
      parts.push(pick(voice.curious, seed + 1));
      break;
    case 'sad':
      parts.push(pick(voice.sad, seed));
      parts.push(pick(voice.curious, seed + 2));
      break;
    case 'happy':
      parts.push(pick(voice.happy, seed));
      parts.push(pick(voice.curious, seed + 2));
      break;
    case 'thanks':
      parts.push(pick(voice.happy, seed + 1));
      break;
    case 'question':
      parts.push(pick(voice.curious, seed + 3));
      parts.push(pick(voice.happy, seed + 1));
      break;
    default:
      parts.push(pick(voice.curious, seed + 1));
      parts.push(pick(voice.curious, seed + 3));
      break;
  }

  const reply = parts.filter(Boolean).join('');
  const suggestions = rotate(character.suggestions || [], seed);

  return { reply, suggestions };
}

function rotate(list, seed) {
  if (!list.length) return [];
  const offset = Math.abs(Math.floor(seed)) % list.length;
  return [...list.slice(offset), ...list.slice(0, offset)].slice(0, 3);
}

export function buildOpeners(scene, tone) {
  const lines = openers?.[scene]?.[tone] || openers.greeting.natural;
  const shuffled = [...lines].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 3);
}

export function buildRoleplayReply(scenario, turn, message) {
  if (!scenario) return '（对方笑了笑）嗯，你说。';
  const stages = scenario.stages || [];
  if (turn < stages.length) return stages[turn];
  if (turn === stages.length) {
    return `（${scenario.partner.split(' ')[0]}点点头）${scenario.closing}`;
  }
  return '（对方笑着听你说，气氛已经轻松下来了。你可以随时结束模拟，看看这次的反馈。）';
}

export function buildRoleplayFeedback(scenario, userMessages) {
  const turns = userMessages.length;
  const text = userMessages.join('');
  const avgLen = turns ? Math.round(text.length / turns) : 0;
  const questionCount = (text.match(/[?？]/g) || []).length;
  const hasPolite = /谢谢|请问|不好意思|打扰|麻烦/.test(text);
  const hasSelf = /我(觉得|喜欢|最近|想|认为|也|准备|在)/.test(text);

  const highlights = [];
  const suggestions = [];

  if (turns >= 3) highlights.push('你坚持把对话推进了下去，没有让它停在第一句，这本身就很不容易。');
  else highlights.push('你愿意迈出第一步，已经比昨天更勇敢一点了。');

  if (questionCount >= 2) highlights.push('你会用提问把话题交还给对方，这让聊天变成了双向的。');
  if (hasPolite) highlights.push('你的表达很有礼貌，对方会更容易放松下来。');
  if (hasSelf) highlights.push('你愿意说出自己的想法，对话因此更有真实感。');
  if (!highlights.length) highlights.push('你完成了这次练习，光是愿意尝试就值得记上一笔。');

  if (avgLen < 8) suggestions.push('试着在回复里多加一句自己的感受，比如「我今天……」，对方的接话空间会更大。');
  if (questionCount === 0) suggestions.push('下次可以补一个开放式问题，让对方也有话可说。');
  if (!hasSelf) suggestions.push('主动分享一件自己的小事，聊天会自然很多。');
  if (turns < 3) suggestions.push('如果不知道说什么，可以从对方上一句话里的细节继续问。');
  if (!suggestions.length) suggestions.push('可以在结尾留一个小钩子，比如「你呢？」，为下一次对话埋个伏笔。');

  const mood = moods.find((m) => m.key === 'happy');

  return {
    turns,
    highlights,
    suggestions,
    scenarioTitle: scenario?.title || '社交情景',
    closing: '每个人的聊天节奏都不一样，不用和谁比较。把这次练习当作一次小小的实验，下一次会更容易一点。',
    badge: { emoji: '🌱', label: '勇敢练习', color: mood?.color || '#C8D5C0' },
  };
}

export function buildWeeklyReview(entries, stickers) {
  const now = Date.now();
  const weekAgo = now - 7 * 86400000;
  const recent = entries.filter((e) => new Date(e.createdAt).getTime() >= weekAgo);
  const recentStickers = stickers.filter((s) => new Date(s.date).getTime() >= weekAgo);

  const moodCount = {};
  for (const e of recent) {
    if (!e.mood) continue;
    moodCount[e.mood] = (moodCount[e.mood] || 0) + 1;
  }
  const topMoodKey = Object.keys(moodCount).sort((a, b) => moodCount[b] - moodCount[a])[0];
  const topMood = moods.find((m) => m.key === topMoodKey) || null;

  let message;
  if (!recent.length) {
    message = '这一周还没有留下记录。没关系，从今天写下一句话开始就好。';
  } else if (recent.length === 1) {
    message = '这一周你愿意停下来记录自己，这是很重要的一步。';
  } else {
    message = `这一周你记录了 ${recent.length} 次心情，` + (topMood ? `最常出现的是「${topMood.label}」。` : '') + '每一条都是你认真生活过的证据。';
  }

  return {
    entryCount: recent.length,
    stickerCount: recentStickers.length,
    topMood,
    moodCount,
    message,
  };
}

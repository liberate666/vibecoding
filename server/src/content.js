// 不配置大模型时的本地规则引擎，保证页面始终有回复可用。

export const VOICES = {
  小满: {
    greeting: [
      '你来啦。我刚好在窗边发呆，现在可以专心听你说话了。',
      '嗨，见到你真好。今天过得怎么样？',
    ],
    nervous: [
      '紧张说明你很在乎这次见面，这不是缺点。',
      '如果不知道说什么，就从「我最近……」开始，说慢一点也没关系。',
    ],
    topic: [
      '不用想一个完美的话题，先说说你今天注意到的一件小事吧。',
      '比起有趣的话题，对方更在意你有没有在认真听。',
    ],
    sad: [
      '听起来今天有点辛苦。你愿意的话，可以多说一点。',
      '先不用急着振作，累的时候歇一会儿也是应该的。',
    ],
    work: [
      '忙了一整天吧。工作之外，有没有哪一刻是属于自己的？',
      '先把肩膀放松一点。今天最让你费神的是哪件事？',
    ],
    thanks: ['不用谢呀，能陪到你就很好。', '跟我说什么都可以，我一直都在。'],
    default: ['嗯，我在听。你说得比你以为的更有意思。', '我把你说的记在心里了。然后呢？'],
  },
  阿屿: {
    greeting: [
      '来啦来啦！今天也要元气满满地去认识新朋友！',
      '嘿！我正想找人说话呢，你来得刚刚好。',
    ],
    nervous: [
      '紧张？太正常了！把对方当成一个也怕冷场的人就行。',
      '别怕，第一句话只要说出口就赢一半了，剩下的交给我。',
    ],
    topic: [
      '试试从「你最近在追什么剧 / 玩什么」开场，几乎不会冷场！',
      '话题不用深，先聊吃的！没有人会拒绝聊好吃的。',
    ],
    sad: ['来，先深呼吸。今天不开心的事，说给我听，我陪你吐槽。', '低落也没关系，明天我们再去把场子热起来！'],
    work: ['上班辛苦啦！下班之后有没有奖励自己点什么？', '工作的事先放一放，走，聊点开心的！'],
    thanks: ['客气啥！下次换你请我喝奶茶。', '跟我还客气，快去认识新朋友！'],
    default: ['哇，这个我喜欢！再多讲一点！', '你这样一说我突然想到——要不要试试主动问对方一个问题？'],
  },
  林间: {
    greeting: ['你来了。风把树叶吹得很响，我刚在听。', '嗯，坐吧。不用急着说话。'],
    nervous: ['慢一点就好。沉默不是失败，只是呼吸。', '不用一次说很多。一句真话，比十句客套有用。'],
    topic: ['从一个具体的小事开始，比如窗外的天气，会自然很多。', '问一个你真的好奇的问题，对方能听出来。'],
    sad: ['嗯，我听见了。今天可以不用表现得很坚强。', '有些情绪需要待一会儿。我在这儿。'],
    work: ['事情多的时候，先做一件就好。今天哪件最要紧？', '累的话，就停一停。世界不会因为你歇一会儿就塌。'],
    thanks: ['嗯。', '不用谢，本来就在。'],
    default: ['嗯，我在。你可以慢慢说。', '这句话背后，好像还有一点别的。要说说吗？'],
  },
  橘子: {
    greeting: ['嘿！我刚刚在跟自己讲冷笑话，你要听吗？', '来得正好，我正愁没人听我说话呢。'],
    nervous: ['尴尬？不存在的！最多算一次免费喜剧表演。', '紧张的时候你就想：反正对方也记不住，大胆说！'],
    topic: [
      '给你个万能开场：「你最近有没有踩到什么离谱的坑？」保证有故事。',
      '聊吃的、聊踩雷、聊小时候的糗事，三件套走天下。',
    ],
    sad: ['先抱一下。要不我讲个冷笑话，你不想笑就不笑，我负责尴尬。', '不开心的时候允许摆烂，我陪你一起摆。'],
    work: ['上班嘛，主要是为了下班。今天有没有摸到一点鱼？', '老板画的饼别真吃，来，我们聊点能吃的。'],
    thanks: ['谢啥，记得给我介绍对象……啊不是，介绍朋友。', '好说好说，夸我两句就行。'],
    default: ['哈哈哈这个可以，我要记到我的段子本里。', '等等，这剧情有点意思，然后呢？'],
  },
}

export const QUESTIONS = {
  小满: ['那你自己是怎么想的呢？', '说这些的时候，你心里是什么感觉？'],
  阿屿: ['要不要现在就试一句？我陪你练！', '你觉得下一步可以怎么做？'],
  林间: ['你想从哪里说起？', '这件事对你来说意味着什么？'],
  橘子: ['这算不算今天的快乐源泉？', '如果给它起个标题，你会叫什么？'],
}

export const SUGGESTIONS = {
  小满: ['今天有点累', '我想聊聊最近的事', '能给我一点勇气吗', '我不知道怎么开口'],
  阿屿: ['教我一句开场白', '我有点社恐', '怎么加入别人的聊天', '帮我热热场'],
  林间: ['我慢慢说', '最近有点迷茫', '想一个人待会儿', '陪我安静一会儿'],
  橘子: ['讲个冷笑话', '我刚刚社死了', '怎么化解尴尬', '给我一个话题'],
}

const KEYWORDS = [
  ['nervous', ['紧张', '社恐', '尴尬', '害怕', '不敢', '不知道说什么', '冷场']],
  ['sad', ['难过', '伤心', '累', '烦', 'emo', '崩溃', '孤独', '一个人']],
  ['work', ['工作', '上班', '加班', '老板', '同事', '会议']],
  ['topic', ['话题', '聊什么', '开场', '搭话', '怎么聊']],
  ['greeting', ['你好', '嗨', 'hello', 'hi', '在吗', '早上好', '晚上好']],
  ['thanks', ['谢谢', '感谢', '多谢']],
]

function pick(list) {
  return list[Math.floor(Math.random() * list.length)]
}

export function suggestionsFor(name) {
  const pool = [...(SUGGESTIONS[name] || SUGGESTIONS['小满'])]
  const result = []
  while (result.length < 3 && pool.length) {
    result.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
  }
  return result
}

function detect(text) {
  const lowered = String(text || '').toLowerCase()
  for (const [category, words] of KEYWORDS) {
    if (words.some((word) => lowered.includes(word))) return category
  }
  return 'default'
}

export function generateReply(name, text) {
  const voice = VOICES[name] || VOICES['小满']
  const category = detect(text)
  const pool = voice[category] || voice.default
  const line = pick(pool)
  const question = pick(QUESTIONS[name] || QUESTIONS['小满'])
  const reply = /[？?]$/.test(line.trim()) ? line : `${line}${question}`
  return [reply, suggestionsFor(name)]
}

export const SCENE_LABELS = {
  party: '第一次参加聚会',
  classmate: '和同学搭话',
  newfriend: '想认识新朋友',
  join: '加入别人的聊天',
  reply: '回复一条消息',
}

export const OPENINGS = {
  party: {
    natural: ['嗨，我叫{name}。这个位置有人吗？我可以坐这儿吗？', '你好呀，我一个人来的，你呢？'],
    humor: ['我观察你半天了——你也是不知道跟谁说话才站在这儿的吧？', '你好，我是今晚的专业角落选手，要不要组个队？'],
    polite: ['你好，打扰一下。我是第一次来，想认识一下大家，方便加个联系方式吗？', '你好，刚才听你们聊天很有意思，我可以加入吗？'],
  },
  classmate: {
    natural: ['同学你好，你这本笔记看起来好认真，可以借我看看吗？', '嗨，我们好像是一个班的？我叫{name}。'],
    humor: ['同学，你也在为这门课掉头发吗？我们可能是战友。', '打扰一下，请问你也是被老师点名点怕了的人吗？'],
    polite: ['你好，我是{name}，坐在你后面。以后有不懂的地方可以请教你吗？', '不好意思打扰了，你知道这个作业的具体要求吗？'],
  },
  newfriend: {
    natural: ['嗨，我叫{name}。看你也在等车，今天人好多啊。', '你好呀，我们好像在同一个活动群里？你是做什么的？'],
    humor: ['你好，我社恐，但今天决定勇敢一次。给你一个认识我的机会？', '我们好像都在假装看手机，不如聊两句？'],
    polite: ['你好，冒昧打扰一下。我叫{name}，觉得你刚才说的观点很有意思。', '你好，可以认识一下吗？我叫{name}。'],
  },
  join: {
    natural: ['你们在聊什么呀？听起来挺有意思的，我可以加入吗？', '刚才那句话我听到了，我也刚好想说这个。'],
    humor: ['我听到了关键词，雷达响了，算我一个！', '你们聊得这么热闹，我在旁边快憋不住了。'],
    polite: ['不好意思，听到你们在聊这个话题，我也很感兴趣，方便一起聊吗？', '打扰一下，你们说的那部剧我也看过，可以加入吗？'],
  },
  reply: {
    natural: ['好呀，听起来不错！你方便说下具体时间吗？', '收到～我这边没问题，到时候见。'],
    humor: ['可以可以，只要不让我早起，一切好说。', '收到！已读，且认真回了，是不是很感动？'],
    polite: ['好的，谢谢你告诉我。我确认一下时间后再回复你。', '收到，谢谢邀请。我安排一下时间，晚点答复你。'],
  },
}

const TONE_TIPS = {
  natural: '自然版的关键是「像平时说话」，不用追求金句。',
  humor: '幽默版适合气氛轻松时用，先自嘲，不要拿对方开玩笑。',
  polite: '礼貌版适合正式场合，给对方留出拒绝的空间。',
}

export function generateOpenings(scene, tone, name = '我') {
  const safeScene = OPENINGS[scene] ? scene : 'newfriend'
  const safeTone = ['natural', 'humor', 'polite'].includes(tone) ? tone : 'natural'
  const lines = OPENINGS[safeScene][safeTone].map((line) => line.replaceAll('{name}', name))
  return [lines, TONE_TIPS[safeTone]]
}

export function evaluateScene(messages) {
  const seen = (Array.isArray(messages) ? messages : []).filter(
    (item) => item && item.role === 'user' && String(item.content || '').trim(),
  )
  const count = seen.length
  const text = seen.map((item) => String(item.content)).join('')
  const avgLen = text.length / Math.max(count, 1)
  const asked = text.includes('？') || text.includes('?')
  const shared = text.includes('我')

  let score = 1
  const comments = []
  if (count >= 2) {
    score += 1
    comments.push('你主动说了不止一句，对话被你接住了。')
  }
  if (avgLen >= 8) {
    score += 1
    comments.push('你的表达有细节，对方更容易接话。')
  }
  if (asked) {
    score += 1
    comments.push('你向对方提了问题，这是让聊天继续的关键动作。')
  }
  if (shared) {
    score += 1
    comments.push('你分享了自己的信息，关系是双向靠近的。')
  }

  score = Math.max(1, Math.min(5, score))
  if (count === 0) {
    comments.splice(0, comments.length, '这次还没有开口，也没关系。下次可以先准备一句最简单的「你好」。')
  } else if (score >= 4) {
    comments.push('下次可以试着多停顿一下，给对方回应你的空间。')
  } else {
    comments.push('下次试试在结尾加一句「你呢？」，把话题递回去。')
  }

  const stickers = {
    5: ['⭐', '成功破冰'],
    4: ['☀️', '社交小达人'],
    3: ['💌', '主动交流'],
    2: ['🌱', '勇敢开口'],
    1: ['🌱', '勇敢开口'],
  }
  const titles = ['', '刚刚起步', '有点紧张但很棒', '自然地聊起来了', '很会接话', '破冰成功']
  return {
    score,
    title: titles[score],
    comments: comments.slice(0, 4),
    sticker: { emoji: stickers[score][0], name: stickers[score][1] },
  }
}

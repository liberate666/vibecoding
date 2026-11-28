const BASE = '/api'

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || '网络好像断了一下，请稍后再试')
  }
  return data
}

function post(path, body = {}) {
  return request(path, { method: 'POST', body: JSON.stringify(body) })
}

export const api = {
  home: () => request('/home/'),
  aiStatus: () => request('/ai/status/'),
  characters: () => request('/characters/'),
  chatHistory: (id) => request(`/chat/${id}/`),
  sendChat: (id, content) => post(`/chat/${id}/`, { content }),
  topics: (scene = '') => request(`/topics/${scene ? `?scene=${scene}` : ''}`),
  drawTopic: (scene = '') => request(`/topics/draw/${scene ? `?scene=${scene}` : ''}`),
  favoriteTopic: (id) => post(`/topics/${id}/favorite/`),
  opening: (payload) => post('/icebreaker/opening/', payload),
  feedback: (messages) => post('/icebreaker/feedback/', { messages }),
  diaries: () => request('/diaries/'),
  saveDiary: (payload) => post('/diaries/', payload),
  tasks: () => request('/tasks/'),
  completeTask: (id) => post(`/tasks/${id}/complete/`),
  async tts(text, character) {
    const res = await fetch(`${BASE}/tts/`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, character }),
    })
    if (!res.ok) throw new Error('语音合成暂不可用')
    return res.blob()
  },
}

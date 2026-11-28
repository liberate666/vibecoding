const request = async (path, options = {}) => {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    let message = '请求失败了，请稍后再试';
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }

  return res.json();
};

export const api = {
  getState: () => request('/state'),
  getChat: (id) => request(`/chat/${id}`),
  sendMessage: (id, message) =>
    request(`/chat/${id}`, { method: 'POST', body: JSON.stringify({ message }) }),
  clearChat: (id) => request(`/chat/${id}`, { method: 'DELETE' }),

  setMood: (key) => request('/mood', { method: 'POST', body: JSON.stringify({ key }) }),

  addJournal: (payload) =>
    request('/journal', { method: 'POST', body: JSON.stringify(payload) }),
  deleteJournal: (id) => request(`/journal/${id}`, { method: 'DELETE' }),

  randomTopic: (scene) =>
    request(`/topics/random${scene ? `?scene=${encodeURIComponent(scene)}` : ''}`),
  favoriteTopic: (id) => request(`/topics/${id}/favorite`, { method: 'POST' }),

  openers: (scene, tone) =>
    request('/openers', { method: 'POST', body: JSON.stringify({ scene, tone }) }),

  roleplayReply: (id, turn, message = '') =>
    request(`/roleplay/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ turn, message }),
    }),
  roleplayFeedback: (id, messages) =>
    request(`/roleplay/${id}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ messages }),
    }),

  completeMission: (id) => request(`/missions/${id}/complete`, { method: 'POST' }),
  weeklyReview: () => request('/review/weekly'),
  updateUser: (name) => request('/user', { method: 'PATCH', body: JSON.stringify({ name }) }),
};

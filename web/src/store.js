import { reactive } from 'vue';
import { api } from './api';

export const store = reactive({
  ready: false,
  error: '',
  state: null,

  async load() {
    this.error = '';
    try {
      this.state = await api.getState();
      this.ready = true;
    } catch (err) {
      this.error = err.message || '加载失败';
    }
  },

  async reload() {
    this.state = await api.getState();
    return this.state;
  },

  character(id) {
    return this.state?.characters.find((c) => c.id === id) || null;
  },

  moodOf(key) {
    return this.state?.moods.find((m) => m.key === key) || null;
  },

  async setMood(key) {
    const res = await api.setMood(key);
    this.state.user.moodLog = res.moodLog;
    this.state.todayMood = res.todayMood;
    return res;
  },

  async addJournal(payload) {
    const res = await api.addJournal(payload);
    this.state.user.journals = res.journals;
    await this.refreshReview();
    return res.entry;
  },

  async removeJournal(id) {
    const res = await api.deleteJournal(id);
    this.state.user.journals = res.journals;
    await this.refreshReview();
  },

  async toggleFavorite(topicId) {
    const res = await api.favoriteTopic(topicId);
    this.state.user.favoriteTopics = res.favoriteTopics;
    return res.favorited;
  },

  async completeMission(id) {
    const res = await api.completeMission(id);
    this.state.user = res.user;
    this.state.todayMission = res.todayMission;
    await this.refreshReview();
    return res;
  },

  async refreshReview() {
    this.state.weeklyReview = await api.weeklyReview();
  },
});

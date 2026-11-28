import { createRouter, createWebHistory } from 'vue-router';

import HomeView from './views/HomeView.vue';
import FriendsView from './views/FriendsView.vue';
import ChatView from './views/ChatView.vue';
import LabView from './views/LabView.vue';
import JournalView from './views/JournalView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { title: '首页' } },
    { path: '/friends', name: 'friends', component: FriendsView, meta: { title: 'AI 朋友' } },
    { path: '/chat/:id', name: 'chat', component: ChatView, meta: { title: '聊天' } },
    { path: '/lab', name: 'lab', component: LabView, meta: { title: '破冰实验室' } },
    { path: '/journal', name: 'journal', component: JournalView, meta: { title: '心情日记' } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior() {
    return { top: 0 };
  },
});

router.afterEach((to) => {
  document.title = to.meta?.title
    ? `${to.meta.title} · 纸间来信`
    : '纸间来信 · Between the Lines';
});

export default router;

import { createRouter, createWebHistory } from 'vue-router'

import HomeView from './views/HomeView.vue'
import FriendsView from './views/FriendsView.vue'
import ChatView from './views/ChatView.vue'
import IcebreakerView from './views/IcebreakerView.vue'
import JournalView from './views/JournalView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/friends', name: 'friends', component: FriendsView },
    { path: '/friends/:id', name: 'chat', component: ChatView },
    { path: '/icebreaker', name: 'icebreaker', component: IcebreakerView },
    { path: '/journal', name: 'journal', component: JournalView },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

export default router

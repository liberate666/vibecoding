<script setup>
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { store } from '../store';
import CharacterCard from '../components/CharacterCard.vue';

const router = useRouter();
const state = computed(() => store.state);

const activeType = ref('全部');
const types = computed(() => ['全部', ...new Set(state.value.characters.map((c) => c.type))]);
const filtered = computed(() =>
  activeType.value === '全部'
    ? state.value.characters
    : state.value.characters.filter((c) => c.type === activeType.value)
);

function openChat(id) {
  router.push(`/chat/${id}`);
}
</script>

<template>
  <div>
    <header class="page-head">
      <div>
        <h1>AI 朋友</h1>
        <p>每个角色都有自己的性格和说话方式。选一个舒服的，慢慢聊。</p>
      </div>
      <span class="chip is-active" style="cursor: default">共 {{ state.characters.length }} 位朋友</span>
    </header>

    <div class="filter-row" style="margin-bottom: 22px">
      <button
        v-for="type in types"
        :key="type"
        type="button"
        class="chip"
        :class="{ 'is-active': activeType === type }"
        @click="activeType = type"
      >
        {{ type }}
      </button>
    </div>

    <div class="character-grid">
      <CharacterCard
        v-for="character in filtered"
        :key="character.id"
        :character="character"
        @select="openChat"
      />
    </div>

    <p class="muted" style="margin-top: 22px; text-align: center">
      这些朋友由 AI 扮演，不是真人。聊天记录只保存在你本地的服务端。
    </p>
  </div>
</template>
